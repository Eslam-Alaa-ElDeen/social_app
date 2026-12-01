import express from "express"
import { authentication, authorization, uploadMiddleware} from "../../middleware";
import { responseFormatter } from "../../middleware/response.middleware";
import {RoleEnum, TOKEN_TYPE } from "../../common/utils/index";
import { Validation } from "../../middleware/validation.middleware";
import CommentService from "./comment.service";
import { HydratedDocument } from "mongoose";
import { Iuser } from "../../common/interface/user.interfasce";
import { createCommentSchema, replyCommentSchema} from "./comment.validation";
import { fileTypeValidation, localFileUpload } from "../../common/utils/multer/local.multer.js";

const Router=express.Router;

const router=Router({
    strict:true,
    mergeParams:true,
    caseSensitive:true
});

router.post(
    "/create",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    uploadMiddleware({
            multerMiddleware:localFileUpload({}).array("attachment"),
            validation:fileTypeValidation.image,
            customPath:"Comment"
    }),
    Validation(createCommentSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await CommentService.create(req.body,req.user as HydratedDocument<Iuser>,req.files as Express.Multer.File[])
            return {
                status: 201,
                message: true,
                data
            };
        }
    )
);

router.post(
    "/reply",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    uploadMiddleware({
            multerMiddleware:localFileUpload({}).array("attachment"),
            validation:fileTypeValidation.image,
            customPath:"Comment"
    }),
    Validation(replyCommentSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await CommentService.reply(req.body,req.user as HydratedDocument<Iuser>,req.files as Express.Multer.File[])
            return {
                status: 201,
                message: true,
                data
            };
        }
    )
);

export default router