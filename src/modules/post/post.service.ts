import { UserRepo } from "../../DB/repositories/user.repo";
import mongoose, { HydratedDocument} from "mongoose";

import { FollowRepo } from "../../DB/repositories/follow.repo";
import { PostRepo } from "../../DB/repositories/post.repo";
import { Ipost } from "../../common/interface/post.interface";
import { Iuser } from "../../common/interface/user.interfasce";
import { RedisInstance } from "../../DB/redis.connection.js";
import { tokenService, TokenService } from "../../common/service/token.service.js";
import { cloudInstance, CloudService } from "../../common/service/s3.service.js";
import { BadRequestException, NotFoundException } from "../../common/exception/app.exception.js";
import { createOTP, PrivacyEnum, ReactionEnum } from "../../common/utils/index.js";
import { parseSort } from "../../common/utils/sort.js";
import { FollowStatus } from "../../common/utils/enum/follow.enum.js";


class PostService {
    private readonly userRepo = new UserRepo();
    private readonly followRepo =new FollowRepo()
    private readonly postRepo =new PostRepo()
    private readonly cacheService = RedisInstance;
    private readonly tokenService: TokenService = tokenService;
    private readonly cloudService: CloudService = cloudInstance;
    constructor() {}

    async getPrivacy(user:HydratedDocument<Iuser>){
        const followingList=await this.followRepo.find({
            followerId:user._id,
            status:FollowStatus.accepted
        },{
            page:1,limit:5000
        })
        const followingIds=followingList.data.map((ele)=>ele.followingId)
        
        const friendsList=await this.followRepo.find({
            followerId:{$in:[...followingIds]},
            followingId:user._id,
            status:FollowStatus.accepted
        },{
            page:1,limit:5000
        })
        const friendsIds=friendsList.data.map((ele)=>ele.followerId)

        const filter={$or:[
            {privacy:PrivacyEnum.public},
            {privacy:PrivacyEnum.onlyMe,author:user._id},
            {privacy:PrivacyEnum.friends,author:{$in:[user._id,...friendsIds]}},
        ]};

        return filter;
    }
    async create(
        {content,mentions,sharedBy,privacy,allowShare}:Partial<Ipost>,
        user:HydratedDocument<Iuser>,
        files:Express.Multer.File[]
    ){
        if(!files?.length && !content?.length){
            throw new BadRequestException("Must send at least one of attachment or content")
        }

        if(
            mentions?.length && (await this.userRepo.find({_id:{$in:mentions}})).data.length!=mentions.length
        ){
            throw new NotFoundException("some of mentioned accounts not founded")
        }
        const folderId=createOTP()
        let attachments:string[]=[]
        if(files?.length){
            attachments=await this.cloudService.uploadAssets({files,path:`post/${folderId}`})
        }
        const post=await this.postRepo.createOne({
            data:{
                attachment:attachments,
                author:user._id,
                mentions,
                sharedBy,
                privacy,
                allowShare:(allowShare=="true")?true:false,
                folderId
            }
        })
        return post;
    }

    async update(
        postId:string,
        {content,mentions,privacy,allowShare,removeAttachments,removeMentions}:
            Partial<Ipost> &
            {
                removeMentions:string[],
                removeAttachments:string[],
            },
        user:HydratedDocument<Iuser>,
        files:Express.Multer.File[]
    ){

        if(
            mentions?.length && (await this.userRepo.find({_id:{$in:mentions}})).data.length!=mentions.length
        ){
            throw new NotFoundException("some of mentioned accounts not founded")
        }

        const post=await this.postRepo.findOne({
            _id:postId,author:user._id
        })

        if(!post){
            throw new NotFoundException("Invalid PostId")
        }
        removeAttachments=removeAttachments?.filter(ele=>post.attachment?.includes(ele))

        const postAttachmentsLength=(post.attachment?.length ?? 0) + (files?.length ?? 0) - (removeAttachments?.length ?? 0);
        if(postAttachmentsLength>3){
            throw new BadRequestException("post cannot hold more than 3 files")
        }
        const postContent=content??post.content
        if(!postContent && postAttachmentsLength<1){
            throw new BadRequestException("post cannot be empty")
        }

        let newAttachments:string[]=[];
        if(files?.length){
            newAttachments=await this.cloudService.uploadAssets({files,path:`post/${post.folderId}`})
        }
        let allowShareBool:boolean|undefined=true;
        if(allowShare=="true")
            allowShareBool=true
        else if(allowShare=="false")
            allowShareBool=false
        else
            allowShareBool=undefined

        const uPost=await this.postRepo.findOneAndUpdate({
            _id:postId,
            author:user._id,
            $expr:{
                $lte:[
                    {
                        $size:{
                            $setUnion: [
                                {
                                    $setDifference: [{ $ifNull: ["$attachment", []] },removeAttachments ?? []],
                                },
                                newAttachments ?? [],
                            ]
                        }
                    },
                    3
                ]
            }
        },[
            {
                $set: {
                    content: (postContent as string) ?? post.content,
                    allowShare: allowShareBool??post.allowShare,
                    privacy: privacy ?? post.privacy,
                    mentions: {
                        $setUnion: [
                            {
                                $setDifference: ["$mentions", removeMentions?.map((id) => new mongoose.Types.ObjectId(id))],
                            },
                            mentions?.map((id) => new mongoose.Types.ObjectId(id)),
                        ],
                    },
                    attachment: {
                        $setUnion: [
                            {
                                $setDifference: [{ $ifNull: ["$attachment", []] },removeAttachments ?? []],
                            },
                            newAttachments ?? [],
                        ],
                    },
                },
            },
        ] as unknown as Record<string, unknown>
        )

        if(!uPost){
            if(newAttachments?.length){
                await this.cloudService.deleteAssets({Keys:newAttachments})
            }
            throw new NotFoundException("Invalid Post")
        }

        if(removeAttachments?.length){
            await this.cloudService.deleteAssets({Keys:removeAttachments})
        }

        return uPost;
    }

    async list(
            {page,limit,search,populate,sort}:
            {page?:string,limit?:string,search?:string,populate?:any,sort?:string},
            user:HydratedDocument<Iuser>
        ){
            const { dataInfo, data } = await this.postRepo.find(
                    await this.getPrivacy(user),
                {
                    page:Math.max(1, Number(page) || 1),
                    limit:Math.min(50, Math.max(1, Number(limit) || 10)),
                    search:search?.trim() || "",
                    searchField:"content",
                    sort:parseSort(sort),
                    populate:[
                                {
                                    path: "comments",
                                    populate: { path: "replies" },
                                },
                            ]
                }
            )
            return { dataInfo, data};
    }

    async react(
        reaction: string,
        user: HydratedDocument<Iuser>,
        postId: string
    ) {
        const post = await this.postRepo.findOneAndUpdate(
            {
                _id: postId,
                ...(await this.getPrivacy(user)),
            },
            [
                {
                    $set: {
                        reactions: {
                            $let: {
                                vars: {
                                    userReactions: {
                                        $filter: {
                                            input: { $ifNull: ["$reactions", []] },
                                            as: "item",
                                            cond: { $eq: ["$$item.createdBy", user._id] },
                                        },
                                    },
                                },
                                in: {
                                    $cond: [
                                        { $gt: [{ $size: "$$userReactions" }, 0] },
                                        // if true then check
                                        {
                                            $cond: [
                                                { $eq: [{ $first: "$$userReactions.reaction" }, reaction] },
                                                // if same reaction then delete
                                                {
                                                    $filter: {
                                                        input: { $ifNull: ["$reactions", []] },
                                                        as: "item",
                                                        cond: { $ne: ["$$item.createdBy", user._id] },
                                                    },
                                                },
                                                // if not the same then change
                                                {
                                                    $map: {
                                                        input: { $ifNull: ["$reactions", []] },
                                                        as: "item",
                                                        in: {
                                                            $cond: [
                                                                { $eq: ["$$item.createdBy", user._id] },
                                                                {
                                                                    $mergeObjects: [
                                                                        "$$item",
                                                                        {
                                                                            reaction,
                                                                            updatedAt: "$$NOW",
                                                                        },
                                                                    ],
                                                                },
                                                                "$$item",
                                                            ],
                                                        },
                                                    },
                                                },
                                            ],
                                        },
                                        // if not then add
                                        {
                                            $concatArrays: [
                                                { $ifNull: ["$reactions", []] },
                                                [
                                                    {
                                                        createdBy: user._id,
                                                        reaction,
                                                        updatedAt: "$$NOW",
                                                        createdAt: "$$NOW",
                                                    },
                                                ],
                                            ],
                                        },
                                    ],
                                },
                            },
                        },
                    },
                },
            ] as any
        );

        if (!post) {
            throw new NotFoundException("Fail to find this post");
        }
        return post;
    }

}

export default new PostService();