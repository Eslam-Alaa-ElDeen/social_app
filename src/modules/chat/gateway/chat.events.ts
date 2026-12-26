import { Server, Socket } from "socket.io"
import chatService from "../chat.service.js"


class ChatEvents{
    constructor(){}

    hiBack=async(socket:Socket)=>{
        socket.on("hiback",async(data:any)=>{
            await chatService.hiBack(data)
        })
    }
    sendMessage=async(socket:Socket,io:Server)=>{
        socket.on("sendMessage",async(data:any)=>{
            await chatService.sendMessage(data,socket,io)
        })
    }
}

export const chatEventsInstance=new ChatEvents()
