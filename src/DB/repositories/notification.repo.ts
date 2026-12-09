
import {
    Model,
} from "mongoose";

import { MainRepo } from "./main.repo.js";
import { Inotification } from "../../common/interface";
import { notificationModel } from "../models/notification.model";



export  class NotificationRepo extends MainRepo<Inotification> {
    constructor(public readonly model: Model<Inotification> = notificationModel) {
        super(model);
    }
}


