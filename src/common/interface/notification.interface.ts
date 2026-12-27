import mongoose from "mongoose";
import { NotificationTargetEnum, NotificationTypeEnum } from "../utils/enum/notification.enum.js";
import { AccountStatusEnum } from "../utils/enum/db.enum.js";

export interface Inotification{
    recipientId:string |mongoose.Types.ObjectId,
    senderId:string |mongoose.Types.ObjectId,
    type:NotificationTypeEnum,
    targetId:string |mongoose.Types.ObjectId,
    isRead?:boolean,
    targetModel:NotificationTargetEnum,
    readAt?:Date,
    status:AccountStatusEnum;
    changeStatusAt?:Date;
    createdAt: Date;
    updatedAt: Date;
}