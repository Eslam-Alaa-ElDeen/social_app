import mongoose from "mongoose";
import { Ipost, Ireactions } from "../../common/interface";
import {
    AccountStatusEnum,
    PrivacyEnum,
    ReactionEnum,
} from "../../common/utils/index.js";

export const reactionSchema = new mongoose.Schema<Ireactions>(
    {
        createdBy: {
            type: mongoose.Types.ObjectId,
            ref: "User",
            required: true,
        },
        reaction: {
            type: String,
            enum: ReactionEnum,
            required: true,
        }
    }
);


const postSchema = new mongoose.Schema<Ipost>(
    {
        author: {
            type: mongoose.Types.ObjectId,
            ref: "User",
            required: true,
        },
        content:{
            type:String,
            maxLength:8000,
            minLength:5,
            required:function(this){
                return !this?.attachment?.length
            }
        },
        attachment:[String],
        mentions:{
            type:[mongoose.Types.ObjectId],
            ref:"User",
            default:[]
        },
        reactions:[reactionSchema],
        privacy:{
            type:String,
            enum:PrivacyEnum,
            default:PrivacyEnum.public
        },
        sharedBy:{
            type:[mongoose.Types.ObjectId] ,
        },
        allowShare:{
            type: Boolean,
            default: true
        },
        folderId:{
            type:Number,
            required:true
        },
        status:{
            type:String,
            enum:AccountStatusEnum,
            default:AccountStatusEnum.active
        },
        changeStatusAt:Date
        

    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
        toJSON:{virtuals:true},
        toObject:{virtuals:true}
    }
);

postSchema.virtual("comments",{
    localField:"_id",
    foreignField:"postId",
    ref:"Comment"
})


export const postModel =
    mongoose.models.Post || mongoose.model<Ipost>("Post", postSchema);
