import mongoose from "mongoose";
import {
    AccountStatusEnum,
    PrivacyEnum,
    ReactionEnum,
} from "../utils/index.js";

type userType=string[]

export interface Ireactions {
    createdBy:mongoose.Types.ObjectId
    reaction:ReactionEnum
}

export interface Ipost {
    folderId:number;
    content?:string;
    author:mongoose.Types.ObjectId |string;
    attachment?:string[];
    mentions?:userType;
    reactions?:Ireactions[];
    privacy:PrivacyEnum;
    sharedBy:userType;
    allowShare?:boolean | string;
    status:AccountStatusEnum;
    changeStatusAt?:Date;
    createdAt: Date;
    updatedAt: Date;
}
