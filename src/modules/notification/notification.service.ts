import { UserRepo } from "../../DB/repositories/user.repo.js";
import mongoose, { HydratedDocument } from "mongoose";

import { FollowRepo } from "../../DB/repositories/follow.repo.js";
import { PostRepo } from "../../DB/repositories/post.repo.js";
import { CommentRepo } from "../../DB/repositories/comment.repo.js";
import { RedisInstance } from "../../DB/redis.connection.js";
import { cloudInstance, CloudService } from "../../common/service/s3.service.js";
import { NotificationRepo } from "../../DB/repositories/notification.repo.js";
import { Iuser } from "../../common/interface/user.interfasce.js";
import { parseSort } from "../../common/utils/sort.js";
import { BadRequestException, NotFoundException } from "../../common/exception/app.exception.js";


class NotificationService {
    private readonly userRepo = new UserRepo();
    private readonly followRepo =new FollowRepo()
    private readonly postRepo =new PostRepo()
    private readonly commentRepo =new CommentRepo()
    private readonly notificationRepo =new NotificationRepo()
    private readonly cacheService = RedisInstance;
    private readonly cloudService: CloudService = cloudInstance;

    constructor() {}

    async list(
        { page, limit }: { page?: string; limit?: string },
        user: HydratedDocument<Iuser>
    ) {
        const data = await this.notificationRepo.paginate(
            { recipientId: user._id },
            {
                page: Math.max(1, Number(page) || 1),
                limit: Math.min(50, Math.max(1, Number(limit) || 10)),
                sort: { createdAt: -1},
                populate: [{ path: "senderId", select: "fullName image" }],
            }
        );
        return data;
    }

    async countUnread(
        user: HydratedDocument<Iuser>
    ) {
        const data = await this.notificationRepo.countDocuments({
            recipientId:user._id,
            isRead:false
        })
        return {count:data};
    }

    async readOne(
        user: HydratedDocument<Iuser>,
        notificationId:string
    ) {
        const data=await this.notificationRepo.findOneAndUpdate({
            recipientId:user._id,
            _id:new mongoose.Types.ObjectId(notificationId),
            isRead:false
        },{
            isRead:true,
            readAt:new Date()
        })
        if(!data)throw new NotFoundException("No Notification to read")
        return "Notification marked as read successfully";
    }
    async readAll(
        user: HydratedDocument<Iuser>,
    ) {
        await this.notificationRepo.updateMany({
            filter:{
                recipientId:user._id
            },update:{
                isRead:true,
                readAt:new Date()
            }})

        return "Notifications marked as read successfully";
    }

}

export default new NotificationService();