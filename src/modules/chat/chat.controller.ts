import express from "express"
import { responseFormatter } from "../../middleware/response.middleware.js";
import chatService from "./chat.service.js";
import { Types } from "mongoose";
import { authentication } from "../../middleware/authentication.middleware.js";
import { TOKEN_TYPE } from "../../common/utils/index.js";


const Router=express.Router;

const router=Router({
    strict:true,
    mergeParams:true,
    caseSensitive:true
});

router.get('/',
    authentication(TOKEN_TYPE.access),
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




export default router