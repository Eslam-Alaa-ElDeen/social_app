import mongoose from "mongoose";
import { Ifollow } from "../../common/interface/follow.interface.js";
import { FollowStatus } from "../../common/utils/enum/follow.enum.js";


const followSchema = new mongoose.Schema<Ifollow>(
    {
        followerId:{
            type:mongoose.Types.ObjectId,
            required:true,
            index:true,
            ref:"User"
        },
        followingId:{
            type:mongoose.Types.ObjectId,
            required:true,
            index:true,
            ref:"User"
        },
        status:{
            type:String,
            enum:FollowStatus,
            default:FollowStatus.accepted
        },
        changeStatusAt:Date
    },
    {
        timestamps: true,
        strict: true,
        strictQuery: true,
    }
);

followSchema.index({
    followerId:1,
    followingId:1
},{
    unique:true
})

followSchema.pre(["find","findOne","countDocuments"],async function(){
    const query:any=this.getFilter();
    if(query.paranoid!=false){
        this.setQuery({...query,status:{$ne:FollowStatus.archive}})
    }
})

followSchema.pre(["updateOne","updateMany","findOneAndUpdate"],async function(){
    const query:any=this.getFilter();
    const update=this.getUpdate() as any;

    if(update.status==FollowStatus.accepted){
        this.setQuery({...query,status:{$eq:FollowStatus.archive}})
    }else if(update.status==FollowStatus.archive){
        this.setQuery({...query,status:{$ne:FollowStatus.archive}})
    }

    if(!update.status && query.paranoid!=false){
        this.setQuery({...query,status:{$ne:FollowStatus.archive}})
    }

    this.setUpdate({
        ...this.getUpdate(),
        ...(update.status?{changeStatusAt:new Date()}:{})
    })
})

followSchema.pre(["deleteOne","deleteMany","findOneAndDelete"],async function(){
    const query:any=this.getFilter();

    if(!query.force){
        this.setQuery({...query,status:{$eq:FollowStatus.archive}})
    }
})

export const followModel =
    mongoose.models.Follow || mongoose.model<Ifollow>("Follow", followSchema);
