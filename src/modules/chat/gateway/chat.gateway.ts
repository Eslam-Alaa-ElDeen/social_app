import { Server, Socket } from "socket.io"
import { chatEventsInstance } from "./chat.events.js"


class ChatGateway{
    constructor(){}

    registerEvents=async(socket:Socket,io:Server)=>{
        await chatEventsInstance.hiBack(socket)
        await chatEventsInstance.sendMessage(socket,io)
        await chatEventsInstance.joinRoom(socket)
        await chatEventsInstance.sendGroupMessage(socket,io)
    }

}

export const chatGatewayInstance=new ChatGateway()
