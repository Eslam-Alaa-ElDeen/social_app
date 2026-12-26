import { HydratedDocument, Types } from "mongoose";
import { ChatRepo } from "../../DB/repositories/chat.repo.js";
import { NotFoundException } from "../../common/exception/app.exception.js";
import { Server, Socket } from "socket.io";
import { UserRepo } from "../../DB/repositories/user.repo.js";
import { Iuser } from "../../common/interface/user.interfasce.js";
import { RedisInstance } from "../../DB/redis.connection.js";


class ChatService{
    private readonly chatRepo=new ChatRepo()
    private readonly userRepo=new UserRepo()
    constructor(){}
    //===========rest===================
    viewChat=async(
        {userId}:{userId:string},
        myId:Types.ObjectId,
        {limit=5,page=1}:{limit:number,page:number}
    )=>{
        const chat=await this.chatRepo.findOne({
            participants:{$all:[myId,new Types.ObjectId(userId)]}
        },{
            populate:[{path:"participants"}]
        },{
            messages:{
                $slice:[-(page*limit),limit]  //start and limitation
            }
        })
        // if(!chat)throw new NotFoundException("Chat Not Found")
        return{data:chat}
    }



    //==========socket=============
    hiBack=async(data:any)=>{
        console.log("=============================================================");
        console.log(data)
        console.log("=============================================================");
    }

    sendMessage=async(data:{content:any,sendTo:any},socket:Socket,io:Server)=>{
        const {content,sendTo}=data
        const createdBy=socket.data.user._id

        const user=await this.userRepo.findById(sendTo) as HydratedDocument<Iuser>
        if(!user)throw new NotFoundException("UserId Not Found")
        const chat=await this.chatRepo.findOneAndUpdate({
            participants:{$all:[createdBy,user._id]}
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

        io.to(await RedisInstance.socketMembers({id:createdBy})).emit("successMessage",{content})
        io.to(await RedisInstance.socketMembers({id:user._id})).emit("newMessage",{content,from:socket.data.user})
        return{data:chat}
    }
}

export default new ChatService()