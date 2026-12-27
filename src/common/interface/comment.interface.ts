import mongoose from "mongoose";
import { Ireactions } from "./post.interface";
import { AccountStatusEnum } from "../utils/index.js";

type userType=string[]



export interface Icomment {
    assetsId:string;
    content?:string;
    attachment?:string[];
    mentions?:userType;
    author:mongoose.Types.ObjectId |string;
    reactions?:Ireactions[];
    postId:mongoose.Types.ObjectId,
    replyCommentId?:mongoose.Types.ObjectId,
    status:AccountStatusEnum;
    changeStatusAt?:Date;
    createdAt: Date;
    updatedAt: Date;
}
