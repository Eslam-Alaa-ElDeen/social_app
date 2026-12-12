import { authenticationGQL } from "../../../middleware/authentication.middleware.js"
import postService from "../post.service.js"

export class PostResolver{
    private postService=postService
    constructor(){}

    getPost=async(parent:any,args:{id:string},ctx:any)=>{
        const post=await this.postService.getPostGQL(args.id as string)
        console.log({auth:ctx.req.headers.authorization})
        const {userGQL,payloadGQL}=await authenticationGQL({req:ctx.req})
        console.log({userGQL,payloadGQL})
        return post

    }
}

export const postResolver=new PostResolver() 