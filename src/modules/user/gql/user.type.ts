import { GraphQLInt, GraphQLList, GraphQLObjectType, GraphQLString } from "graphql";


export const getUserType=
    new GraphQLObjectType({
        name:"getUser",
        fields:{
            id:{type:GraphQLInt},
            age:{type:GraphQLInt},
            name:{type:GraphQLString}
        }
    })
    
export const getUsersType=
    new GraphQLList(new GraphQLObjectType({
        name:"getUsers",
        fields:{
            id:{type:GraphQLInt},
            age:{type:GraphQLInt},
            name:{type:GraphQLString}
        }
    }))

export const createUserType=
    new GraphQLList(new GraphQLObjectType({
        name:"createUser",
        fields:{
            id:{type:GraphQLInt},
            age:{type:GraphQLInt},
            name:{type:GraphQLString}
        }
    }))