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

chatSchema.pre(["find","findOne","countDocuments"],async function(){
    const query:any=this.getFilter();
    if(query.paranoid!=false){
        this.setQuery({...query,status:{$ne:AccountStatusEnum.archive}})
    }
})

chatSchema.pre(["updateOne","updateMany","findOneAndUpdate"],async function(){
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

chatSchema.pre(["deleteOne","deleteMany","findOneAndDelete"],async function(){
    const query:any=this.getFilter();

    if(!query.force){
        this.setQuery({...query,status:{$eq:AccountStatusEnum.archive}})
    }
})

export const chatModel=mongoose.models.Chat || mongoose.model<Ichat>("Chat",chatSchema)

