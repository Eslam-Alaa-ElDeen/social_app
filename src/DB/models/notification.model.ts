import mongoose from "mongoose";
import { Inotification } from "../../common/interface";
import {
    AccountStatusEnum,
    NotificationTargetEnum,
    NotificationTypeEnum,
} from "../../common/utils/index";


const notificationSchema = new mongoose.Schema<Inotification>(
    {
        recipientId: {
            type: mongoose.Types.ObjectId,
            ref: "User",
            required: true,
        },
        senderId: {
            type: mongoose.Types.ObjectId,
            ref: "User",
            required: true,
        },
        type: {
            type: String,
            enum: NotificationTypeEnum,
            required: true,
        },
        targetId: {
            type: mongoose.Types.ObjectId,
            refPath: "targetModel",
            required: true,
        },
        targetModel: {
            type: String,
            enum: NotificationTargetEnum,
            required: true,
        },
        isRead: {
            type: Boolean,
            default: false,
        },
        readAt: Date,
        status:{
            type:String,
            enum:AccountStatusEnum,
            default:AccountStatusEnum.active
        },
        changeStatusAt:Date,
    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
    }
);

notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, isRead: 1 });


export const notificationModel =
    mongoose.models.Notification || mongoose.model<Inotification>("Notification", notificationSchema);

