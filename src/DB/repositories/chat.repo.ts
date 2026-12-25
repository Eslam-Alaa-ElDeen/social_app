
import { Ichat } from "../../common/interface";
import { chatModel } from "../models/chat.model";
import { MainRepo } from "./main.repo";
import { Model } from "mongoose";



export  class ChatRepo extends MainRepo<Ichat> {
    constructor(public readonly model: Model<Ichat> = chatModel as any) {
        super(model);
    }
}
