import { Types } from "mongoose";
import { AccountStatusEnum } from "../utils/enum/db.enum.js";

export interface Imessage{
    content:string,
    createdBy:Types.ObjectId
}

export interface Ichat{
    //ovo
    createdBy:Types.ObjectId,//the man who start the conversion to make the direction of him on chat
    messages:Imessage[],
    participants:Types.ObjectId[]
    status:AccountStatusEnum;
    changeStatusAt?:Date;

    //ovm
    group?:string,
    groupImage:string,
    roomId:string
}