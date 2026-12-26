import { Server, Socket } from "socket.io";
import { RedisInstance } from "../../DB/redis.connection";
import { decodeToken } from "../../middleware/authentication.middleware";
import{Server as httpServer}from'http'
import { chatGatewayInstance } from "../chat/gateway/chat.gateway.js";

export class SocketGateway{
    constructor(){}

    async initIo(httpServer:httpServer){
        const io=new Server(httpServer,{cors:{origin:"*"}})

        io.use(async(socket:Socket,next)=>{
            try {
                const authorization=
                    socket.handshake.auth.authorization||
                    socket.handshake.headers.authorization

                const result=await decodeToken({authorization})
                const user=result.user;
                socket.data.user=user
                next()
            } catch (error:any) {
                console.log(error.message)
                next(error) //without it the client waits forever
            }
        })

        io.on("connection",async(socket:Socket)=>{
            socket.emit("hi",('hello from backend'))
            //disconnect is an event on the socket itself, not on io
            socket.on("disconnect",async()=>{
                await RedisInstance.socketRem({id:socket.data.user._id,value:socket.id})
                console.log("after  ",await RedisInstance.socketMembers({id:socket.data.user._id}))
            })
            await chatGatewayInstance.registerEvents(socket,io)
            await RedisInstance.socketAdd({id:socket.data.user._id,value:socket.id})
            console.log("before  ",await RedisInstance.socketMembers({id:socket.data.user._id}))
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