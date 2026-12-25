import { RoleEnum } from "../../../common/utils/index.js"
import { authenticationGQL } from "../../../middleware/authentication.middleware.js"
import { authorizationGQL } from "../../../middleware/authorization.middleware.js"
import { validationGQL } from "../../../middleware/validation.middleware.js"
import postService from "../post.service.js"
import { getPostGQLSchema } from "../post.validation.js"

export class PostResolver{
    private postService=postService
    constructor(){}

    getPost=async(parent:any,args:{id:string},ctx:any)=>{//parent like this keyword returned on field
        await validationGQL(getPostGQLSchema,args)
        const {userGQL,payloadGQL}=await authenticationGQL({req:ctx.req})
        await authorizationGQL([RoleEnum.admin, RoleEnum.user],userGQL)
        const post=await this.postService.getPostGQL(args.id as string)
        return post

    }
}

export const postResolver=new PostResolver() 