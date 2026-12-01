
import { Icomment } from "../../common/interface";
import { commentModel } from "../models/comment.model";
import { MainRepo } from "./main.repo";
import { Model } from "mongoose";



export  class CommentRepo extends MainRepo<Icomment> {
    constructor(public readonly model: Model<Icomment> = commentModel) {
        super(model);
    }
}


