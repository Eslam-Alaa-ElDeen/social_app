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
import { BadRequestException, NotFoundException } from "../../common/exception/app.exception.js";
import { createOTP } from "../../common/utils/index.js";
import postService from "../post/post.service.js";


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
                mentions?.length && (await this.userRepo.find({_id:{$in:mentions}})).data.length!=mentions.length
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
                mentions?.length && (await this.userRepo.find({_id:{$in:mentions}})).data.length!=mentions.length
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



}

export default new CommentService();

