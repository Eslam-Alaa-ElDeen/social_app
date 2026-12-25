import { Server, Socket } from "socket.io"
import { chatEventsInstance } from "./chat.events.js"


class ChatGateway{
    constructor(){}

    registerEvents=async(socket:Socket,io:Server)=>{
        await chatEventsInstance.hiBack(socket)
    }

}

export const chatGatewayInstance=new ChatGateway()
