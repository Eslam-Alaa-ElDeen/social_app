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
        socket.on("sendMessage",(data)=>chatService.sendMessage(data,socket,io))
    }
    joinRoom=async(socket:Socket)=>{
        socket.on("join_room",(data)=>chatService.joinRoom(data,socket))
    }
    sendGroupMessage=async(socket:Socket,io:Server)=>{
        socket.on("sendGroupMessage",(data)=>chatService.sendGroupMessage(data,socket,io))
    }
}

export const chatEventsInstance=new ChatEvents()
