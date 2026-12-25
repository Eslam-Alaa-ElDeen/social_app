import * as zod from "zod";
import { generalRules } from "../../common/utils/generelRules.js";
import { PrivacyEnum, ReactionEnum } from "../../common/utils/index.js";


export const createPostSchema ={
    body:zod.object({
        content: zod.string().min(5,"content to short").max(5000).optional(),
        author:generalRules.id.optional(),
        mentions:zod.array(generalRules.id).min(1).max(5).optional().transform((arr) => [...new Set(arr)]),
        allowShare:zod.string(),
        privacy:zod.enum(PrivacyEnum).default(PrivacyEnum.public),
        sharedBy:zod.array(generalRules.id).min(1).max(5).optional(),
    }),
    files:zod.array(generalRules.file).optional()
}

export const updatePostSchema ={
    body:zod.object({
        content: zod.string().min(5,"content to short").max(5000).optional(),
        mentions:zod.array(generalRules.id).min(1).max(5).optional().transform((arr) => [...new Set(arr)]),
        removeMentions:zod.array(generalRules.id).min(1).max(5).optional().transform((arr) => [...new Set(arr)]),
        removeAttachments:zod.array(zod.string()).min(1).max(3).optional().transform((arr) => [...new Set(arr)]),
        allowShare:zod.boolean().default(true).optional(),
        privacy:zod.enum(PrivacyEnum).default(PrivacyEnum.public).optional(),

    }),
    files:zod.array(generalRules.file).optional(),
    params:zod.object({
        postId:generalRules.id
    })
}

export const listSchema = {
    query: zod.object({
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
        search: zod.string().trim().max(100, "Search cannot exceed 100 characters.").optional(),
        sort: zod
            .string()
            .trim()
            .regex(/^[-]?[A-Za-z][A-Za-z0-9_.]*$/, "Enter a valid sort field.")
            .max(50, "Sort field cannot exceed 50 characters.")
            .optional(),
    }).strict(),
};

export const reactionSchema ={
    params:zod.object({
        postId:generalRules.id
    }),
    body:zod.object({
        reaction:zod.enum(ReactionEnum).default(ReactionEnum.like)
    })
}
export const getPostSchema ={
    params:zod.object({
        postId:generalRules.id
    })
}

export const getPostGQLSchema=zod.object({
    id:generalRules.id
})