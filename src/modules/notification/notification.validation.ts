import * as zod from "zod";
import { generalRules } from "../../common/utils/generelRules.js";
import mongoose from "mongoose";

export const notificationListSchema = {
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
    })
}
export const notificationReadOneSchema = {
    params: zod.object({
        notificationId:generalRules.id
    })
};