
import { Ipost } from "../../common/interface";
import { MainRepo } from "./main.repo";
import { postModel } from "../models/post.model";
import { Model } from "mongoose";



export  class PostRepo extends MainRepo<Ipost> {
    constructor(public readonly model: Model<Ipost> = postModel) {
        super(model);
    }
}


