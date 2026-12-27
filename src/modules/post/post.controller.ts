import express from "express"
import { authentication, authorization, uploadMiddleware} from "../../middleware";
import { responseFormatter } from "../../middleware/response.middleware";
import { ReactionEnum, RoleEnum, TOKEN_TYPE } from "../../common/utils/index";
import { Validation } from "../../middleware/validation.middleware";
import postService from "./post.service";
import { HydratedDocument } from "mongoose";
import { Iuser } from "../../common/interface/user.interfasce";
import { createPostSchema, getPostSchema, listSchema, reactionSchema, updatePostSchema } from "./post.validation";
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
        customPath:"User"
    }),
    Validation(createPostSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await postService.create(req.body,req.user as HydratedDocument<Iuser>,req.files as Express.Multer.File[])
            return {
                status: 201,
                message: true,
                data
            };
        }
    )
);
router.patch(
    "/updatePost/:postId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    uploadMiddleware({
            multerMiddleware:localFileUpload({}).array("attachment"),
            validation:fileTypeValidation.image,
            customPath:"User"
    }),
    Validation(updatePostSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await postService.update(req.params.postId as string,req.body,req.user as HydratedDocument<Iuser>,req.files as Express.Multer.File[])
            return {
                status: 201,
                message: true,
                data
            };
        }
    )
);
router.get(
    "/list",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(listSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await postService.list(req.query,req.user as HydratedDocument<Iuser>)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);
router.get(
    "/myPosts",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(listSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await postService.myPosts(req.query,req.user as HydratedDocument<Iuser>)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);
router.get(
    "/get-post/:postId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(getPostSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await postService.getPost(req.params.postId as string,req.user as HydratedDocument<Iuser>)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);
router.delete(
    "/delete/:postId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(getPostSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await postService.delete(req.params.postId as string,req.user as HydratedDocument<Iuser>)
            return {
                status: 200,
                message: true,
                data,
                extra:"post deleted successfully"
            };
        }
    )
);
router.post(
    "/reaction/:postId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(reactionSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await postService.react(req.body.reaction as ReactionEnum,req.user as HydratedDocument<Iuser>,req.params.postId as string)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);

export default router