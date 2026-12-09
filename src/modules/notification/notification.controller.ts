import express from "express"
import { authentication, authorization} from "../../middleware";
import { responseFormatter } from "../../middleware/response.middleware.js";
import NotificationService from "./notification.service.js"
import { RoleEnum, TOKEN_TYPE } from "../../common/utils/index.js";
import { Validation } from "../../middleware/validation.middleware.js";
import { HydratedDocument } from "mongoose";
import { Iuser } from "../../common/interface/user.interfasce.js";
import { notificationListSchema, notificationReadOneSchema } from "./notification.validation.js";

const Router=express.Router;

const router=Router({
    strict:true,
    mergeParams:true,
    caseSensitive:true
});

router.get(
    "/",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(notificationListSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await NotificationService.list(req.query,req.user as HydratedDocument<Iuser>)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);
router.get(
    "/count-unread",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await NotificationService.countUnread(req.user as HydratedDocument<Iuser>)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);
router.patch(
    "/read/:notificationId",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    Validation(notificationReadOneSchema),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await NotificationService.readOne(req.user as HydratedDocument<Iuser>,req.params.notificationId as string)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);
router.patch(
    "/read-all",
    authentication(TOKEN_TYPE.access),
    authorization([RoleEnum.admin, RoleEnum.user]),
    responseFormatter(
        async (
            req: express.Request,
            res: express.Response,
            next: express.NextFunction
        ) => {
            const data=await NotificationService.readAll(req.user as HydratedDocument<Iuser>)
            return {
                status: 200,
                message: true,
                data
            };
        }
    )
);

export default router