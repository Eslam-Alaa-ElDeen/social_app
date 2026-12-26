import { HydratedDocument, Types } from "mongoose";
import { ChatRepo } from "../../DB/repositories/chat.repo.js";
import { BadRequestException, ConflictException, NotFoundException } from "../../common/exception/app.exception.js";
import { Server, Socket } from "socket.io";
import { UserRepo } from "../../DB/repositories/user.repo.js";
import { Iuser } from "../../common/interface/user.interfasce.js";
import { RedisInstance } from "../../DB/redis.connection.js";
import { FollowRepo } from "../../DB/repositories/follow.repo.js";
import { FollowStatus } from "../../common/utils/enum/follow.enum.js";
import {randomUUID}from"crypto"
import { Request } from "express";
import { cloudInstance, CloudService } from "../../common/service/s3.service.js";
import type { ZodType } from "zod";
import { sendGroupMessageSchema, sendMessageSchema } from "./chat.validation.js";


//never send the whole user document to other users (it has the password hash)
const publicUserFields="fName lName fullName image"

class ChatService{
    private readonly chatRepo=new ChatRepo()
    private readonly userRepo=new UserRepo()
    private readonly followRepo=new FollowRepo()
    private readonly cloudService: CloudService = cloudInstance;
    
    constructor(){}
    //===========rest===================
    viewChat=async(
        {userId}:{userId:string},
        myId:Types.ObjectId,
        {limit=5,page=1}:{limit:number,page:number}
    )=>{
        const chat=await this.chatRepo.findOne({
            participants:{$all:[myId,new Types.ObjectId(userId)]},
            group:{$exists:false} //private chat only
        },{
            populate:[{path:"participants",select:publicUserFields}]
        },{
            messages:{
                $slice:[-(page*limit),limit]  //start and limitation
            }
        })
        // if(!chat)throw new NotFoundException("Chat Not Found")
        return{data:chat}
    }
    getGroup=async(
        user:HydratedDocument<Iuser>,
        groupId:string,
        {limit=5,page=1}:{limit:number,page:number}
    )=>{
        const chat=await this.chatRepo.findOne({
            _id:new Types.ObjectId(groupId),
            participants:{$all:[user._id]},
            group:{$exists:true} //private chat only
        },{
            populate:[
                {path:"participants",select:publicUserFields},
                {path:"messages.createdBy",select:publicUserFields}
            ]
        },{
            messages:{
                $slice:[-(page*limit),limit]  //start and limitation
            }
        })
        if(!chat)throw new NotFoundException("Chat Not Found")
        return{data:chat}
    }

    viewGroupChat=async(
        {groupId}:{groupId:string},
        myId:Types.ObjectId,
        {limit=5,page=1}:{limit:number,page:number}
    )=>{
        const chat=await this.chatRepo.findOne({
            _id:new Types.ObjectId(groupId),
            participants:myId, //members only
            group:{$exists:true}
        },{
            populate:[{path:"messages.createdBy",select:publicUserFields}]
        },{
            messages:{
                $slice:[-(page*limit),limit]
            }
        })
        if(!chat)throw new NotFoundException("Group Not Found")
        return{chat}
    }

    createGroup=async({
        participants,
        group
    }:{
        participants:string[],
        group:string
    },
        user:HydratedDocument<Iuser>,
        file?:Express.Multer.File
    )=>{
        const uniqueIds=[...new Set(participants.map((id)=>new Types.ObjectId(id).toString()))]
            .filter((id)=>id!==user._id.toString())
        if(!uniqueIds.length)
            throw new BadRequestException("Group Must Have At Least One Other Participant")

        const followingList=await this.followRepo.find({
            followerId:user._id,
            followingId:{$in:uniqueIds},
            status:FollowStatus.accepted
        })
        const followingIds=followingList.map((ele)=>ele.followingId)

        const friendsList=await this.followRepo.find({
            followerId:{$in:followingIds},
            followingId:user._id,
            status:FollowStatus.accepted
        })
        const friendsIds=friendsList.map((friend)=>friend.followerId)

        const existsParticipants=await this.userRepo.find({
            _id:{$in:friendsIds}
        })

        if(uniqueIds.length!==existsParticipants.length)
            throw new ConflictException("Some Users Don't Exist Or Aren't Your Friends")

        const roomId=randomUUID()
        let image:string|undefined

        if(file){
            image=await this.cloudService.uploadAsset({file,path:`Chat/${roomId}`})
        }

        let chat
        try{
            chat=await this.chatRepo.createOne({
                data:{
                    createdBy:user._id,
                    group,
                    ...(image?{groupImage:image}:{}),
                    messages:[],
                    participants:[user._id,...existsParticipants.map((ele)=>ele._id)],
                    roomId
                }
            })
        }catch(error){
            if(image)await this.cloudService.deleteAsset({Key:image}).catch(()=>{})
            throw error
        }

        return{data:chat}
    }

    //==========socket=============

    private parsePayload=<T>(schema:ZodType<T>,data:unknown):T=>{
        const result=schema.safeParse(data)
        if(!result.success)
            throw new BadRequestException(result.error.issues[0]?.message,result.error.issues)
        return result.data
    }

    private emitToSockets=(io:Server,socketIds:string[],event:string,payload:object)=>{
        if(socketIds.length)io.to(socketIds).emit(event,payload)
    }

    private senderPreview=(user:HydratedDocument<Iuser>)=>({
        _id:user._id.toString(),
        fName:user.fName,
        lName:user.lName,
        image:user.image??null
    })

    joinRoom=async({roomId}:{roomId:string},socket:Socket)=>{
        const chat=await this.chatRepo.findOne({
            roomId:String(roomId),
            group:{$exists:true},
            participants:socket.data.user._id //members only
        })
        if(!chat)throw new NotFoundException("Group Not Found")
        await socket.join(chat.roomId)
    }

    sendGroupMessage=async(data:unknown,socket:Socket,io:Server)=>{
        const {content,groupId}=this.parsePayload(sendGroupMessageSchema,data)
        const createdBy=socket.data.user._id

        const chat=await this.chatRepo.findOneAndUpdate({
            _id:new Types.ObjectId(groupId),
            participants:createdBy, //members only
            group:{$exists:true}
        },{
            $push:{messages:{content,createdBy}}
        }as any)
        if(!chat)throw new NotFoundException("Group Not Found")

        const mySockets=await RedisInstance.socketMembers({id:createdBy})
        this.emitToSockets(io,mySockets,"successMessage",{content,groupId})
        io.to(chat.roomId).except(mySockets).emit("newMessage",{
            content,
            groupId,
            from:this.senderPreview(socket.data.user)
        })
    }

    sendMessage=async(data:unknown,socket:Socket,io:Server)=>{
        const {content,sendTo}=this.parsePayload(sendMessageSchema,data)
        const createdBy=socket.data.user._id
    
        if (createdBy.toString() === sendTo.toString()) {
            throw new BadRequestException("You cannot send a message to yourself");
        }

        const user=await this.userRepo.findById(sendTo) as HydratedDocument<Iuser>
        if(!user)throw new NotFoundException("UserId Not Found")
        const chat=await this.chatRepo.findOneAndUpdate({
            participants:{$all:[createdBy,user._id]},
            group:{$exists:false} //private chat only
        },{
            $push:{
                messages:{
                    content,
                    createdBy
                }
            }
        }as any)
        if(!chat){
            const chat=await this.chatRepo.createOne({
                data:{
                    createdBy,
                    messages:[{content,createdBy}],
                    participants:[createdBy,user._id]
                }
            })
        }

        this.emitToSockets(io,await RedisInstance.socketMembers({id:createdBy}),"successMessage",{content,sendTo})
        this.emitToSockets(io,await RedisInstance.socketMembers({id:user._id}),"newMessage",{
            content,
            from:this.senderPreview(socket.data.user)
        })
        return{data:chat}
    }
}

export default new ChatService()