import { UserRepo } from "../../DB/repositories/user.repo";

import { FollowRepo } from "../../DB/repositories/follow.repo";
import { PostRepo } from "../../DB/repositories/post.repo";
import { RedisInstance } from "../../DB/redis.connection.js";
import { tokenService, TokenService } from "../../common/service/token.service.js";
import { cloudInstance, CloudService } from "../../common/service/s3.service.js";
import { CommentRepo } from "../../DB/repositories/comment.repo.js";
import mongoose, { HydratedDocument, Types } from "mongoose";
import { Iuser } from "../../common/interface/user.interfasce.js";
import { Icomment } from "../../common/interface/comment.interface.js";
import { BadRequestException, NotFoundException, UnauthorizedException } from "../../common/exception/app.exception.js";
import { createOTP, NotificationTargetEnum, NotificationTypeEnum } from "../../common/utils/index.js";
import postService from "../post/post.service.js";
import { parseSort } from "../../common/utils/sort.js";
import { Ipost } from "../../common/interface/post.interface.js";
import notificationService from "../notification/notification.service.js";


class CommentService {
    private readonly userRepo = new UserRepo();
    private readonly followRepo =new FollowRepo()
    private readonly postRepo =new PostRepo()
    private readonly commentRepo =new CommentRepo()
    private readonly cacheService = RedisInstance;
    private readonly tokenService: TokenService = tokenService;
    private readonly cloudService: CloudService = cloudInstance;
    private readonly postService=postService
    constructor() {}


    async create(
            { content, postId ,mentions}: Partial<Icomment>,
            user: HydratedDocument<Iuser>,
            files: Express.Multer.File[]
        ) {
            const post = await this.postRepo.findOne({
                _id: postId?.toString()!,
                ...(await this.postService.getPrivacy(user)),
            }) as HydratedDocument<Ipost>;
            if (!post) {
                throw new NotFoundException("Invalid PostId");
            }
            if (files?.length>1) {
                throw new BadRequestException("You Can only upload one file");
            }
            if (!files?.length && !content?.trim()?.length) {
                throw new BadRequestException("Must send at least one of attachment or content");
            }

            if(
                mentions?.length && (await this.userRepo.find({_id:{$in:mentions}})).length!=mentions.length
            ){
                throw new NotFoundException("some of mentioned accounts not founded")
            }

            const assetsId = createOTP();
            let attachments: string[] = [];
            if (files?.length) {
                attachments = await this.cloudService.uploadAssets({
                    files,
                    path: `Post/${post.folderId}/Comment/${assetsId}`,
                });
            }
            let comment
            try {
                comment = await this.commentRepo.createOne({
                    data: {
                        attachment: attachments,
                        author: user._id,
                        assetsId,
                        content,
                        postId,
                        mentions
                    },
                });

            } catch (err) {
                if (attachments?.length) {
                    await this.cloudService.deleteAssets({Keys:attachments}).catch(() => null);
                }
                throw err;
            }

            await notificationService.makeNotification({
                type:NotificationTypeEnum.comment,
                sender:user._id,
                recipient:post.author as Types.ObjectId,
                target:post._id,
                body:`${user.fullName} commented on your post`,
                targetModel:NotificationTargetEnum.post,
                title:"New comment"
            })
            

            return comment;
    }

    async reply(
            { replyCommentId,content, postId ,mentions}:
            {replyCommentId:string,content:string,postId:string,mentions:string[]},
            user: HydratedDocument<Iuser>,
            files: Express.Multer.File[]
        ) {
            const parentComment=await this.commentRepo.findOne({
                _id:new mongoose.Types.ObjectId(replyCommentId)
            },{
                populate:[{path:"postId",match:{...(await this.postService.getPrivacy(user))}}]
            })as HydratedDocument<Icomment>

            const post=await this.postRepo.findOne({
                _id:parentComment?.postId
            })as HydratedDocument<Ipost>

            if(!parentComment?.postId || !post){
                throw new NotFoundException("Fail to find matching comment or Post")
            }
            if (files?.length>1) {
                throw new BadRequestException("You Can only upload one file");
            }
            if (!files?.length && !content?.trim()?.length) {
                throw new BadRequestException("Must send at least one of attachment or content");
            }

            if(
                mentions?.length && (await this.userRepo.find({_id:{$in:mentions}})).length!=mentions.length
            ){
                throw new NotFoundException("some of mentioned accounts not founded")
            }

            let attachments: string[] = [];
            if (files?.length) {
                attachments = await this.cloudService.uploadAssets({
                    files,
                    path: `Post/${post.folderId}/Comment/${parentComment.assetsId}`,
                });
            }
            let comment
            try {
                comment = await this.commentRepo.createOne({
                    data: {
                        attachment: attachments,
                        author: user._id,
                        content,
                        postId:post._id,
                        replyCommentId,
                        mentions,
                        assetsId:parentComment.assetsId
                    },
                });

            } catch (err) {
                if (attachments?.length) {
                    await this.cloudService.deleteAssets({Keys:attachments}).catch(() => null);
                }
                throw err;
            }
            await notificationService.makeNotification({
                type:NotificationTypeEnum.reply,
                sender:user._id,
                recipient:parentComment.author as Types.ObjectId,
                target:parentComment._id,
                body:`${user.fullName} replied on your comment`,
                targetModel:NotificationTargetEnum.comment,
                title:"New reply"
            })
            return comment;
    }

    async list(
            {page,limit,search,populate,sort}:
            {page?:string,limit?:string,search?:string,populate?:any,sort?:string},
            user:HydratedDocument<Iuser>,
            {postId}:{postId:string}
        ){

            const post=await this.postRepo.findOne({
                _id:new mongoose.Types.ObjectId(postId),
                ...(await this.postService.getPrivacy(user))
            }) as HydratedDocument<Ipost>

            if(!post){
                throw new NotFoundException("Invalid Post Id or Not Authorized")
            }
            const  data  = await this.commentRepo.paginate(
                {postId: post._id,replyCommentId: { $exists: false }},
                {
                    page:Math.max(1, Number(page) || 1),
                    limit:Math.min(50, Math.max(1, Number(limit) || 10)),
                    search:search?.trim() || "",
                    searchField:"content",
                    sort:parseSort(sort),
                    populate:[{path:"replies"}]
                }
            )
            return  data;
    }
    async getOne(
        commentId: string,
        user: HydratedDocument<Iuser>,
    ) {
        const comment = await this.commentRepo.findOne(
            {
                _id: new mongoose.Types.ObjectId(commentId),
            },
            {
                populate: [
                    {
                        path: "postId",
                        match: { ...(await this.postService.getPrivacy(user)) },
                    },
                    {
                        path:"replyCommentId"
                    }
                ]
            }
        );
        if (!comment || !comment.postId) {
            throw new NotFoundException("Comment not found or not authorized");
        }
        return comment;
    }

    async delete(
        commentId:string,
        user:HydratedDocument<Iuser>
    ){
        const comment = await this.commentRepo.findOne(
            {
                _id: new mongoose.Types.ObjectId(commentId),
            }
        )as HydratedDocument<Icomment>
        
        if (!comment || !comment?.postId) {
            throw new NotFoundException("Comment not found or not authorized");
        }
        if(user._id.toString()!=comment.author.toString()){
            throw new UnauthorizedException("Not Authorized");
        }
        const postKeys = comment.attachment ?? [];
        const replyComments=await this.commentRepo.find({
            replyCommentId:comment._id
        })
        
        const replyCommentKeys:string[]=[]
        for (const comment of replyComments) {
            if(Array.isArray(comment.attachment) && comment.attachment.length > 0){
                replyCommentKeys.push(...comment.attachment);
            }
        }

        const allKeys=[...postKeys,...replyCommentKeys]
        if (allKeys.length > 0) {
            await this.cloudService.deleteAssets({ Keys: allKeys });
        }
        const replyCommentsIds=replyComments.map((ele=>ele._id))
        const deletedComments=await this.commentRepo.deleteMany({
            filter:{
                _id:{$in:[
                    new mongoose.Types.ObjectId(commentId),
                    ...(replyCommentsIds)
                ]}
            }
        })
        const targetIds=[comment._id,...replyCommentsIds]
        await notificationService.deleteNotificationsByTargets({target:targetIds})
        return deletedComments;
    }

    async update(
        commentId:string,
        {content,mentions,removeAttachments,removeMentions}:
            Partial<Icomment> &
            {
                removeMentions:string[],
                removeAttachments:string[],
            },
        user:HydratedDocument<Iuser>,
        files:Express.Multer.File[]
    ){

        if(
            mentions?.length && (await this.userRepo.find({_id:{$in:mentions}})).length!=mentions.length
        ){
            throw new NotFoundException("some of mentioned accounts not founded")
        }
        const comment = await this.commentRepo.findOne(
            {
                _id: new mongoose.Types.ObjectId(commentId),
            }
        )as HydratedDocument<Icomment>
        
        if (!comment || !comment.postId) {
            throw new NotFoundException("Comment not found or not authorized");
        }
        if(user._id.toString()!=comment.author.toString()){
            throw new UnauthorizedException("Not Authorized");
        }

        const post=await this.postRepo.findOne({
            _id:comment.postId
        })
        if (!post) {
            throw new NotFoundException("Post not found");
        }
        removeAttachments=removeAttachments?.filter(ele=>comment.attachment?.includes(ele))

        const commentAttachmentsLength=(comment.attachment?.length ?? 0) + (files?.length ?? 0) - (removeAttachments?.length ?? 0);
        if(commentAttachmentsLength>1){
            throw new BadRequestException("comment cannot hold more than 1 files")
        }
        const commentContent=content??comment.content
        if(!commentContent && commentAttachmentsLength<1){
            throw new BadRequestException("comment cannot be empty")
        }

        let newAttachments:string[]=[];
        if(files?.length){
            newAttachments=await this.cloudService.uploadAssets({files,path:`Post/${post?.folderId}/Comment/${comment?.assetsId}`})
        }

        const uComment=await this.commentRepo.findOneAndUpdate({
            _id:comment._id,
            author:comment.author,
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
                    1
                ]
            }
        },[
            {
                $set: {
                    content: (commentContent as string) ?? comment.content,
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

        if(!uComment){
            if(newAttachments?.length){
                await this.cloudService.deleteAssets({Keys:newAttachments})
            }
            throw new NotFoundException("Invalid comment")
        }

        if(removeAttachments?.length){
            await this.cloudService.deleteAssets({Keys:removeAttachments})
        }
        

        return uComment;
    }
    async react(
        reaction: string,
        user: HydratedDocument<Iuser>,
        commentId: string
    ) {
        const existing = await this.commentRepo.findOne({ _id: commentId });
        if (!existing) {
            throw new NotFoundException("Fail to find this comment");
        }

        const post = await this.postRepo.findOne({
            _id: existing.postId,
            ...(await this.postService.getPrivacy(user)),
        });

        if (!post) {
            throw new NotFoundException("Fail to find this comment");
        }

        const comment = await this.commentRepo.findOneAndUpdate(
            {
                _id: commentId,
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

        if (!comment) {
            throw new NotFoundException("Fail to find this comment");
        }

        const targetReact=existing?.reactions?.filter((react)=> react.createdBy.toString()==user._id.toString())??[]
        if(targetReact[0]?.reaction==reaction){
            await notificationService.deleteNotification({
                type:NotificationTypeEnum.commentReaction,
                sender:user._id,
                recipient:comment.author as Types.ObjectId,
                target:comment._id
            })
        }else{
            await notificationService.makeNotification({
                type:NotificationTypeEnum.commentReaction,
                sender:user._id,
                recipient:comment.author as Types.ObjectId,
                target:comment._id,
                body:`${user.fullName} reacted with "${reaction}" to your comment`,
                targetModel:NotificationTargetEnum.comment,
                title:"New reaction"
            })
        }
        return comment;
    }
}

export default new CommentService();

