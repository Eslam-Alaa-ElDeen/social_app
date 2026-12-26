import { UserRepo } from "../../DB/repositories/user.repo.js";
import mongoose, { HydratedDocument, mongo } from "mongoose";

import { FollowRepo } from "../../DB/repositories/follow.repo.js";
import { AppException, BadRequestException, ConflictException, NotFoundException, UnauthorizedException } from "../../common/exception/app.exception.js";
import { Iuser } from "../../common/interface/user.interfasce.js";
import { NotificationTargetEnum, NotificationTypeEnum, ProfileStatus } from "../../common/utils/index.js";
import { FollowStatus } from "../../common/utils/enum/follow.enum.js";
import { NotificationRepo } from "../../DB/repositories/notification.repo.js";
import notificationService from "../notification/notification.service.js";

class FollowService {
    private readonly userRepo = new UserRepo();
    private readonly followRepo =new FollowRepo()
    private readonly notificationRepo =new NotificationRepo()

    constructor() {}
    async follow(user:HydratedDocument<Iuser>,{followerId,followingId}:{followerId:string,followingId:string}) {
        if (user._id.toString()!=followerId) {
            throw new UnauthorizedException("You are not authorized to perform this action")
        }
        
        if (!mongoose.isValidObjectId(followingId)) {
            throw new BadRequestException("Invalid following user id");
        }

        if(followerId==followingId)
            throw new ConflictException("You can't make follow for Yourself")

        const follower=new mongoose.Types.ObjectId(followerId)
        const following=new mongoose.Types.ObjectId(followingId)

        const existUser=await this.userRepo.findById(followingId)

        if(!existUser)
            throw new BadRequestException("following not found")

        const existingFollow=await this.followRepo.findOne({
            followerId:follower,followingId:following
        })

        if (existingFollow) {
            throw new BadRequestException("you already following this user")
        }
        
        const createFollow=await this.followRepo.create({
            data:{
                followerId:follower,
                followingId:following
            }
        })

        if(existUser.profileStatus==ProfileStatus.private){
            createFollow.status=FollowStatus.pending
            await createFollow.save()
            await notificationService.makeNotification({
                type:NotificationTypeEnum.followRequest,
                sender:follower,
                recipient:following,
                body:`${user.fullName} wants to follow you`,
                target:follower,
                targetModel:NotificationTargetEnum.user,
                title:"New follow request"
            })
            return "Follow request sent"
        }
        await notificationService.makeNotification({
            type:NotificationTypeEnum.follow,
            sender:follower,
            recipient:following,
            body:`${user.fullName} follows you`,
            target:follower,
            targetModel:NotificationTargetEnum.user,
            title:"New follow"
        })
        return createFollow
    }

    async unFollow(user:HydratedDocument<Iuser>,{followerId,followingId}:{followerId:string,followingId:string}){
        if (user._id.toString() !== followerId) {
            throw new UnauthorizedException("You are not authorized to perform this action");
        }

        if (!mongoose.isValidObjectId(followingId)) {
            throw new BadRequestException("Invalid following user id");
        }

        if (followerId === followingId) {
            throw new BadRequestException("You can't unfollow yourself");
        }

        const follower = new mongoose.Types.ObjectId(followerId);
        const following = new mongoose.Types.ObjectId(followingId);

        const deletedFollow = await this.followRepo.findOneAndDelete({
            followerId: follower,
            followingId: following,
        });

        if (!deletedFollow) {
            throw new BadRequestException("You are not following this user");
        }
        await Promise.all([
            notificationService.deleteNotification({
                type: NotificationTypeEnum.followRequest,
                sender: follower,
                recipient: following,
                target: follower,
            }),
            notificationService.deleteNotification({
                type: NotificationTypeEnum.follow,
                sender: follower,
                recipient: following,
                target: follower,
            }),
            notificationService.deleteNotification({
                type: NotificationTypeEnum.followAccepted,
                sender: following,
                recipient: follower,
                target: following,
            }),
        ]);
        return deletedFollow;
    }

}

export default new FollowService();