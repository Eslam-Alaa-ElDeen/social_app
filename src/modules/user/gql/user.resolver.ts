import userService from "../user.service.js"


export class UserResolver{
    private userService=userService
    constructor(){}

    getUser=async()=>{

    }
}

export const userResolver=new UserResolver()