import { Types } from "mongoose";

export interface Imessage{
    content:string,
    createdBy:Types.ObjectId
}

export interface Ichat{
    //ovo
    createdBy:Types.ObjectId,//the man who start the conversion to make the direction of him on chat
    messages:Imessage[],
    participants:Types.ObjectId[]

    //ovm
    group?:string,
    groupImage:string,
    roomId:string
}