import express from "express"
import { responseFormatter } from "../../middleware/response.middleware.js";
import chatService from "./chat.service.js";
import { HydratedDocument, HydrateOptions, Types } from "mongoose";
import { authentication } from "../../middleware/authentication.middleware.js";
import { RoleEnum, TOKEN_TYPE } from "../../common/utils/index.js";
import { authorization } from "../../middleware/authorization.middleware.js";
import { Iuser } from "../../common/interface/user.interfasce.js";
import { uploadMiddleware } from "../../middleware/multer.middleware.js";
import { Validation } from "../../middleware/validation.middleware.js";
import { fileTypeValidation, localFileUpload } from "../../common/utils/multer/local.multer.js";
import { createGroupSchema, getGroupSchema, viewChatSchema } from "./chat.validation.js";


const Router=express.Router;

const router=Router({
    strict:true,
    mergeParams:true,
    caseSensitive:true
});

router.get('/',
    authentication(TOKEN_TYPE.access),
    Validation(viewChatSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response, 
            next: express.NextFunction
        ) => {
            const data=await chatService.viewChat(
                req.params as {userId:string},
                req.user?._id as Types.ObjectId,
                {
                    limit:Number(req.query.limit)||5,
                    page:Number(req.query.page)||1
                }
            )
            return {
                status: 200,
                message: true,
                data:data
            };
        }
))
router.get('/group/:groupId',
    authentication(TOKEN_TYPE.access),
    Validation(getGroupSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await chatService.getGroup(
                req.user as HydratedDocument<Iuser>,
                req.params.groupId as string,
                {
                    limit:Number(req.query.limit)||5,
                    page:Number(req.query.page)||1
                }
            )
            return {
                status: 200,
                message: true,
                data:data
            };
        }
))
router.post('/create',
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.user]),
    uploadMiddleware({
        multerMiddleware:localFileUpload({}).single("attachment"),
        validation:fileTypeValidation.image,
        customPath:"Chat"
    }),
    Validation(createGroupSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await chatService.createGroup(
                req.body,
                req.user as HydratedDocument<Iuser>,
                req.file
            )
            return {
                status: 201,
                message: true,
                data
            };
        }
))




export default router