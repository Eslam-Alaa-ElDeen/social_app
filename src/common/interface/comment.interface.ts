import mongoose from "mongoose";
import { Ireactions } from "./post.interface";

type userType=string[]



export interface Icomment {
    assetsId:string;
    content?:string;
    attachment?:string[];
    mentions?:userType;
    author:mongoose.Types.ObjectId |string;
    reactions?:Ireactions[];
    postId:mongoose.Types.ObjectId,
    replayCommentId?:mongoose.Types.ObjectId,
    createdAt: Date;
    updatedAt: Date;
}
