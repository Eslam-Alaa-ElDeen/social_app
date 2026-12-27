import { Server, Socket } from "socket.io";
import { RedisInstance } from "../../DB/redis.connection";
import { decodeToken } from "../../middleware/authentication.middleware";
import{Server as httpServer}from'http'
import { chatGatewayInstance } from "../chat/gateway/chat.gateway.js";
import { ALLOWED_ORIGINS } from "../../config/config.service.js";

export class SocketGateway{
    private io?:Server
    constructor(){}

    closeSession(jti?:string){
        if(jti)this.io?.in(`session:${jti}`).disconnectSockets(true)
    }

    closeUser(userId:string){
        this.io?.in(`user:${userId}`).disconnectSockets(true)
    }

    async initIo(httpServer:httpServer){
        const io=new Server(httpServer,{cors:{origin:ALLOWED_ORIGINS}})
        this.io=io

        io.use(async(socket:Socket,next)=>{
            try {
                const authorization=
                    socket.handshake.auth.authorization||
                    socket.handshake.headers.authorization

                const result=await decodeToken({authorization})
                const user=result.user;
                socket.data.user=user
                socket.data.jti=result.payload.jti
                next()
            } catch (error:any) {
                console.log(error.message)
                next(error) //without it the client waits forever
            }
        })

        io.on("connection",async(socket:Socket)=>{
            await socket.join([`user:${socket.data.user._id}`,`session:${socket.data.jti}`])
            socket.emit("hi",('hello from backend'))
            socket.on("disconnect",async()=>{
                await RedisInstance.socketRem({id:socket.data.user._id,value:socket.id})
            })
            await chatGatewayInstance.registerEvents(socket,io)
            await RedisInstance.socketAdd({id:socket.data.user._id,value:socket.id})
        })
    }
}

export const socketInstance=new SocketGateway()

//socket.emit()             -> the man who send only
//io.emit()                 -> make  a response for all
//socket.broadcast.emit()   -> make a response for all except the sender
//socket.to().emit()        -> send to selected socket IDs
//socket.except().emit()    -> send to all except the socket IDs and the sender also
//io.except().emit()        -> send to all except the socket IDs