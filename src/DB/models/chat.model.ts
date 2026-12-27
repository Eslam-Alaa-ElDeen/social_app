import mongoose, { Mongoose, Schema, Types } from "mongoose";
import { Ichat, Imessage } from "../../common/interface/chat.interface.js";
import { AccountStatusEnum } from "../../common/utils/index.js";


const messageSchema=new Schema<Imessage>({
    content:String,
    createdBy:{
        type:Types.ObjectId,
        ref:"User"
    }
},{
    timestamps: true,
    strict: true,
    strictQuery: true,
    toJSON:{virtuals:true},
    toObject:{virtuals:true}
})

const chatSchema=new Schema<Ichat>({
    createdBy:{
        type:Types.ObjectId,
        required:true
    },
    participants:[{
        type:Types.ObjectId,
        required:true,
        ref:"User"
    }],
    messages:[messageSchema],
    group:String,
    groupImage:String,
    roomId:String,
    status:{
        type:String,
        enum:AccountStatusEnum,
        default:AccountStatusEnum.active
    },
    changeStatusAt:Date
},{
    timestamps: true,
    strict: true,
    strictQuery: true,
    toJSON:{virtuals:true},
    toObject:{virtuals:true}
})


export const chatModel=mongoose.models.Chat || mongoose.model<Ichat>("Chat",chatSchema)

