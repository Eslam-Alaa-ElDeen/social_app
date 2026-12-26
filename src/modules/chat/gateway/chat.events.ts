import { Server, Socket } from "socket.io";
import chatService from "../chat.service.js";

class ChatEvents {
    constructor() {}

    sendMessage = (socket: Socket, io: Server) => {
        socket.on("sendMessage", async (data) => {
            try {
                await chatService.sendMessage(data, socket, io);
            } catch (error) {
                const message = error instanceof Error ? error.message : "Internal Server Error";
                socket.emit("custom_error", { message });
                console.error("[sendMessage]", error);
            }
        });
    };

    joinRoom = (socket: Socket) => {
        socket.on("join_room", async (data) => {
            try {
                await chatService.joinRoom(data, socket);
            } catch (error) {
                const message = error instanceof Error ? error.message : "Internal Server Error";
                socket.emit("custom_error", { message });
                console.error("[join_room]", error);
            }
        });
    };

    sendGroupMessage = (socket: Socket, io: Server) => {
        socket.on("sendGroupMessage", async (data) => {
            try {
                await chatService.sendGroupMessage(data, socket, io);
            } catch (error) {
                const message = error instanceof Error ? error.message : "Internal Server Error";
                socket.emit("custom_error", { message });
                console.error("[sendGroupMessage]", error);
            }
        });
    };
}

export const chatEventsInstance = new ChatEvents();