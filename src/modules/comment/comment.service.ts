import { UserRepo } from "../../DB/repositories/user.repo";

import { FollowRepo } from "../../DB/repositories/follow.repo";
import { PostRepo } from "../../DB/repositories/post.repo";
import { RedisInstance } from "../../DB/redis.connection.js";
import { tokenService, TokenService } from "../../common/service/token.service.js";
import { cloudInstance, CloudService } from "../../common/service/s3.service.js";
import { CommentRepo } from "../../DB/repositories/comment.repo.js";
import mongoose, { HydratedDocument } from "mongoose";
import { Iuser } from "../../common/interface/user.interfasce.js";
import { Icomment } from "../../common/interface/comment.interface.js";
import { BadRequestException, NotFoundException, UnauthorizedException } from "../../common/exception/app.exception.js";
import { createOTP } from "../../common/utils/index.js";
import postService from "../post/post.service.js";
import { parseSort } from "../../common/utils/sort.js";
import { Ipost } from "../../common/interface/post.interface.js";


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
            });
            if (!post) {
                throw new NotFoundException("Invalid PostId");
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

            try {
                const comment = await this.commentRepo.createOne({
                    data: {
                        attachment: attachments,
                        author: user._id,
                        assetsId,
                        content,
                        postId,
                        mentions
                    },
                });
                return comment;
            } catch (err) {
                if (attachments?.length) {
                    await this.cloudService.deleteAssets?.({Keys:attachments}).catch(() => null);
                }
                throw err;
            }
    }

    async reply(
            { replyCommentId,content, postId ,mentions}: Partial<Icomment>,
            user: HydratedDocument<Iuser>,
            files: Express.Multer.File[]
        ) {
            const parentComment=await this.commentRepo.findOne({
                _id:replyCommentId
            },{
                populate:[{path:"postId",match:{...(await this.postService.getPrivacy(user))}}]
            })

            if(!parentComment?.postId || parentComment.postId.toString() !== postId?.toString()){
                throw new NotFoundException("Fail to find matching comment")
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
                    path: `Post/${postId!.toString()}/Comment/${parentComment.assetsId}`,
                });
            }

            try {
                const comment = await this.commentRepo.createOne({
                    data: {
                        attachment: attachments,
                        author: user._id,
                        assetsId,
                        content,
                        postId,
                        replyCommentId,
                        mentions
                    },
                });
                return comment;
            } catch (err) {
                if (attachments?.length) {
                    await this.cloudService.deleteAssets?.({Keys:attachments}).catch(() => null);
                }
                throw err;
            }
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
                    populate:populate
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
                    }
                ]
            }
        );
        if (!comment || !comment.postId) {
            throw new NotFoundException("Comment not found or not authorized");
        }
        return comment;
    }

    async delete(commentId:string,user:HydratedDocument<Iuser>){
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

        return deletedComments;
    }

}

export default new CommentService();

