import express from "express"
import { authentication, authorization, uploadMiddleware} from "../../middleware";
import { responseFormatter } from "../../middleware/response.middleware";
import {ReactionEnum, RoleEnum, TOKEN_TYPE } from "../../common/utils/index";
import { Validation } from "../../middleware/validation.middleware";
import CommentService from "./comment.service";
import { HydratedDocument } from "mongoose";
import { Iuser } from "../../common/interface/user.interfasce";
import { commentListSchema, commentReactionSchema, createCommentSchema, deleteCommentSchema, getOneCommentSchema, replyCommentSchema, updateCommentSchema} from "./comment.validation";
import { fileTypeValidation, localFileUpload } from "../../common/utils/multer/local.multer.js";
import commentService from "./comment.service";
import { reactionSchema } from "../post/post.validation.js";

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

router.get(
    "/list/:postId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(commentListSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await commentService.list(
                req.query,
                req.user as HydratedDocument<Iuser>,
                req.params as {postId:string}
            )
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);
router.get(
    "/get-one/:commentId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(getOneCommentSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await commentService.getOne(
                req.params.commentId as string,
                req.user as HydratedDocument<Iuser>
            )
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);
router.delete(
    "/delete/:commentId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(deleteCommentSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await commentService.delete(
                req.params.commentId as string,
                req.user as HydratedDocument<Iuser>
            )
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);

router.patch(
    "/updateComment/:commentId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    uploadMiddleware({
            multerMiddleware:localFileUpload({}).array("attachment"),
            validation:fileTypeValidation.image,
            customPath:"User"
    }),
    Validation(updateCommentSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await commentService.update(
                req.params.commentId as string,
                req.body,
                req.user as HydratedDocument<Iuser>,
                req.files as Express.Multer.File[]
            )
            return {
                status: 201,
                message: true,
                data
            };
        }
    )
);

router.post(
    "/reaction/:commentId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(commentReactionSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await commentService.react(req.body.reaction as ReactionEnum,req.user as HydratedDocument<Iuser>,req.params.commentId as string)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);

export default router