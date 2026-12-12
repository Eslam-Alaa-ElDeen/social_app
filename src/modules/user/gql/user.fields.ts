import { createUserArgs, getUserArgs, } from './user.args';
import { createUserType, getUsersType, getUserType } from './user.type';
import userService from '../user.service';
import { userResolver } from './user.resolver';


export const users=[
    {id:1,name:"eslam",age:20},
    {id:2,name:"ahmed",age:20},
    {id:3,name:"mohamed",age:20},
]
export class UserFieldsGQL{
    private userResolver=userResolver
    constructor(){}

    query=()=>{
        return{
            getUsers:{
                type:getUsersType,
                resolve:()=>{
                    return users
                }
            },
            getUser:{
                type:getUserType,
                args:getUserArgs,
                resolve:(parent:any,args:any,context:any)=>{
                    return userService.getUserGQL(args)
                }
            }
        }
    }

    mutation=()=>{
        return {
            createUser:{
                type:createUserType,
                args:createUserArgs,
                resolve:(parent:any,args:any,context:any)=>{
                    return userService.createUserGQL(parent,args)
                }
            }
        }
    }

}

export const userFieldsInstanceGQL=new UserFieldsGQL()