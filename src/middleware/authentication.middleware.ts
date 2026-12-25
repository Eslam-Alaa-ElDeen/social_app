import type { NextFunction, Request, Response } from "express";
import { ACCESS_TOKEN_SIGNATURE, REFRESH_TOKEN_SIGNATURE } from "../config/config.service.js";
import { TOKEN_TYPE } from "../common/utils/index.js";
import { AppException, BadRequestException, NotFoundException, UnauthorizedException } from "../common/exception/app.exception.js";
import { UserRepo } from "../DB/repositories/user.repo.js";
import { tokenService } from "../common/service/token.service.js";
import { RedisInstance } from "../DB/redis.connection.js";
import { HydratedDocument } from "mongoose";
import { Iuser } from "../common/interface/user.interfasce.js";
const userRepo=new UserRepo()
const getTokenSignature = (tokenType: TOKEN_TYPE): string => {
    if (tokenType === TOKEN_TYPE.access) {
        return ACCESS_TOKEN_SIGNATURE;
    }
    return REFRESH_TOKEN_SIGNATURE;
};


export const decodeToken=async({authorization,tokenType= TOKEN_TYPE.access}:{
    authorization:string,tokenType?: TOKEN_TYPE 
})=>{
    const [key, credential] = authorization.split(" ");
    const signature = getTokenSignature(tokenType);

    if (!key || !credential || key.toLowerCase() !== "bearer") {
        throw new UnauthorizedException("UnAuthorized account");
    }

    const payload = await tokenService.verifyToken({
        payload: credential,
        secret: signature
    });

    const userId = payload?.user?.sub ?? payload?.sub;
    if (!userId) {
        throw new BadRequestException("missing token payload");
    }

    const user = await userRepo.findById(userId);

    if (!user) {
        throw new NotFoundException("invalid account");
    }

    if (await RedisInstance.getValue(tokenService.revokeTokenKey(payload))) {
        throw new UnauthorizedException("you are logged out pls login again");
    }

    if (
        user.changeCredentialTime &&
        payload.iat &&
        user.changeCredentialTime.getTime() > payload.iat * 1000
    ) {
        throw new UnauthorizedException("you are logged out pls login again");
    }

    const userReturn = user as HydratedDocument<Iuser>;
    const payloadReturn = payload;

    return {user:userReturn,payload:payloadReturn}
}

export const authentication = (tokenType: TOKEN_TYPE = TOKEN_TYPE.access) => {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userRepo=new UserRepo()
            const signature = getTokenSignature(tokenType);
            const { authorization } = req.headers;

            if (!authorization) {
                throw new UnauthorizedException("UnAuthorized account");
            }

            const data=await decodeToken({authorization,tokenType})
            req.user=data.user;
            req.payload=data.payload;
            next()
        } catch (error) {
            next(error)
        }
    };
};


export const authenticationGQL = async ({tokenType=TOKEN_TYPE.access,req}: {tokenType?:TOKEN_TYPE,req:Request}) => {
        const userRepo=new UserRepo()
        const signature = getTokenSignature(tokenType);
        const { authorization } = req.headers;

        if (!authorization) {
            throw new UnauthorizedException("UnAuthorized account");
        }

        const [key, credential] = authorization.split(" ");

        if (!key || !credential || key.toLowerCase() !== "bearer") {
            throw new UnauthorizedException("UnAuthorized account");
        }

        const payload = await tokenService.verifyToken({
            payload: credential,
            secret: signature
        });

        const userId = payload?.user?.sub ?? payload?.sub;
        if (!userId) {
            throw new BadRequestException("missing token payload");
        }

        const user = await userRepo.findById(userId);

        if (!user) {
            throw new NotFoundException("invalid account");
        }

        if (await RedisInstance.getValue(tokenService.revokeTokenKey(payload))) {
            throw new UnauthorizedException("you are logged out pls login again");
        }

        if (
            user.changeCredentialTime &&
            payload.iat &&
            user.changeCredentialTime.getTime() > payload.iat * 1000
        ) {
            throw new UnauthorizedException("you are logged out pls login again");
        }

        const userGQL = user as HydratedDocument<Iuser>;
        const payloadGQL = payload;

        return {userGQL,payloadGQL}
    };
