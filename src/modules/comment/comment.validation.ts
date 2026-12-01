import * as zod from "zod";
import { generalRules } from "../../common/utils/generelRules.js";


export const createCommentSchema ={
    body:zod.object({
        content: zod.string().min(5,"content to short").max(500).optional(),
        author:generalRules.id.optional(),
        mentions:zod.array(generalRules.id).min(1).max(5).optional().transform((arr) => [...new Set(arr)]),
        assetsId:zod.string().optional(),
        postId:generalRules.id
    }),
    files:zod.array(generalRules.file).optional()
}
export const replyCommentSchema ={
    body:zod.object({
        content: zod.string().min(5,"content to short").max(500).optional(),
        author:generalRules.id.optional(),
        mentions:zod.array(generalRules.id).min(1).max(5).optional().transform((arr) => [...new Set(arr)]),
        assetsId:zod.string().optional(),
        postId:generalRules.id,
        replayCommentId:generalRules.id
    }),
    files:zod.array(generalRules.file).optional()
}
