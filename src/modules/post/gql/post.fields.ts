import { getPostArgs } from "./post.args"
import { postResolver } from "./post.resolver.js"
import { getPostType } from "./post.type"

export class PostFieldsGQL{
    private postResolver=postResolver
    constructor(){}

    query=()=>{
        return{
            getPost:{
                type:getPostType,
                args:getPostArgs,
                resolve:async(parent:any,args:any,ctx:any)=>{
                    return await this.postResolver.getPost(parent,args,ctx)
                }
            }
        }
    }

    mutation=()=>{
        return {
        }
    }

}

export const postFieldsInstanceGQL=new PostFieldsGQL()