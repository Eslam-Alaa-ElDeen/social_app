import * as zod from "zod";
import { generalRules } from "../../common/utils/generelRules.js";


export const createGroupSchema ={
    body:zod.object({
        group:zod.string().trim().min(2,"Group name must be at least 2 characters long.").max(50,"Group name cannot exceed 50 characters."),
        participants:zod.preprocess(
            (value)=>typeof value==="string"?[value]:value,
            zod.array(generalRules.id).min(1,"Group must have at least 1 participant.")
        )
    })
}
