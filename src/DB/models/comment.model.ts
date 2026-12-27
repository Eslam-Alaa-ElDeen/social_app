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

commentSchema.pre(["find","findOne","countDocuments"],async function(){
    const query:any=this.getFilter();
    if(query.paranoid!=false){
        this.setQuery({...query,status:{$ne:AccountStatusEnum.archive}})
    }
})

commentSchema.pre(["updateOne","updateMany","findOneAndUpdate"],async function(){
    const query:any=this.getFilter();
    const update=this.getUpdate() as any;

    if(update.status==AccountStatusEnum.active){
        this.setQuery({...query,status:{$eq:AccountStatusEnum.archive}})
    }else if(update.status==AccountStatusEnum.archive){
        this.setQuery({...query,status:{$ne:AccountStatusEnum.archive}})
    }

    if(!update.status && query.paranoid!=false){
        this.setQuery({...query,status:{$ne:AccountStatusEnum.archive}})
    }

    this.setUpdate({
        ...this.getUpdate(),
        ...(update.status?{changeStatusAt:new Date()}:{})
    })
})

commentSchema.pre(["deleteOne","deleteMany","findOneAndDelete"],async function(){
    const query:any=this.getFilter();

    if(!query.force){
        this.setQuery({...query,status:{$eq:AccountStatusEnum.archive}})
    }
})

export const commentModel =
    mongoose.models.Comment || mongoose.model<Icomment>("Comment", commentSchema);
