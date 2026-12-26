import express, { NextFunction, Request, Response } from 'express'
import { connectionDB } from './DB/connection.db';
import cors from "cors"
import{rateLimit}from "express-rate-limit"
import { globalError } from './middleware/error.middleware';
import { authRouter, commentRouter, followRouter, postRouter, userRouter,notificationRouter, chatRouter } from './modules/index';
import { AppException } from './common/exception';
import {PORT } from './config/config.service';
import { RedisInstance } from './DB/redis.connection';
import { createHandler } from 'graphql-http/lib/use/express';
import { schema_gql } from './modules/graphql/graphql.schema.js';
import { decodeToken } from './middleware/authentication.middleware.js';
import { Server, Socket} from 'socket.io';
import { socketInstance } from './modules/gateway/socket.gateway.js';
const app:express.Application=express()
app.set("trust proxy", 1);
const port:number=PORT||9000;

const limiter=rateLimit({
    windowMs:60*10*1000,
    limit:3000,
    handler:(req:Request,res:Response)=>{
        res.status(427).json({
            message:"too many requests"
        })
    }
})
export const bootstrap=async()=>{
    app.use(express.json(),cors(),limiter)
    await connectionDB()
    await RedisInstance.connect()

    app.use("/auth",authRouter)
    app.use("/user",userRouter)
    app.use("/follow",followRouter)
    app.use("/post",postRouter)
    app.use("/comment",commentRouter)
    app.use("/notification",notificationRouter)
    app.use("/chat",chatRouter)
    app.use("/uploads",express.static("./uploads"))
    app.use("/graphql",createHandler({schema:schema_gql,context:(req)=>({req})}))

    const httpServer=app.listen(port,()=>{
        console.log("app is listen on port ",port);
    })
    await socketInstance.initIo(httpServer)

    app.get("/",(req:Request,res:Response,next:NextFunction)=>{
        res.status(200).json({
            message:"welcome to eslam alaa server"
        })
    })

    app.use('{/*dumm}',(req:Request,res:Response,next:NextFunction)=>{
        throw new AppException("the url is wrong",404,"not found")
    })

    app.use(globalError)
}