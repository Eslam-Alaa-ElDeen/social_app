import mongoose from "mongoose";
import { reactionSchema } from "./post.model.js";
import { Icomment } from "../../common/interface/comment.interface.js";
import { AccountStatusEnum } from "../../common/utils/index.js";


const commentSchema = new mongoose.Schema<Icomment>(
    {
        author: {
            type: mongoose.Types.ObjectId,
            ref: "User",
            required: true,
        },
        content:{
            type:String,
            maxLength:800,
            minLength:1,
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
        postId:{
            type:mongoose.Types.ObjectId,
            ref:"Post",
            required:true
        },
        replyCommentId:{
            type:mongoose.Types.ObjectId,
            ref:"Comment"
        },
        assetsId:{
            type:String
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

commentSchema.virtual("replies",{
    localField:"_id",
    foreignField:"replyCommentId",
    ref:"Comment"
})


export const commentModel =
    mongoose.models.Comment || mongoose.model<Icomment>("Comment", commentSchema);
