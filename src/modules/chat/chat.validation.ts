import * as zod from "zod";
import { Types } from "mongoose";
import { generalRules } from "../../common/utils/generelRules.js";


export const createGroupSchema ={
    body:zod.object({
        group:zod.string().trim().min(2,"Group name must be at least 2 characters long.").max(50,"Group name cannot exceed 50 characters."),
        participants:zod.preprocess(
            (value)=>typeof value==="string"?[value]:value,
            zod.array(generalRules.id).min(1,"Group must have at least 1 participant.")
        )
    })
}

const paginationQuery=zod.object({
    page: zod
        .string()
        .regex(/^\d+$/, "Page must be a positive integer.")
        .transform(Number)
        .refine((value) => value >= 1, "Page must be at least 1.")
        .optional(),
    limit: zod
        .string()
        .regex(/^\d+$/, "Limit must be a positive integer.")
        .transform(Number)
        .refine((value) => value >= 1 && value <= 100, "Limit must be between 1 and 100.")
        .optional(),
})

const messageContent=zod
    .string("Message content must be a text.")
    .trim()
    .min(1,"Message content cannot be empty.")
    .max(5000,"Message content cannot exceed 5000 characters.")

const socketId=(message:string)=>zod
    .string(message)
    .refine((value)=>Types.ObjectId.isValid(value),message)

//socket events payloads
export const sendMessageSchema=zod.object({
    content:messageContent,
    sendTo:socketId("Invalid User Id")
},"Invalid message payload.")

export const sendGroupMessageSchema=zod.object({
    content:messageContent,
    groupId:socketId("Invalid Group Id")
},"Invalid message payload.")

export const viewChatSchema ={
    params:zod.object({
        userId:generalRules.id
    }),
    query:paginationQuery
}

export const getGroupSchema ={
    params:zod.object({
        groupId:generalRules.id
    }),
    query:paginationQuery
}

