import { GraphQLInt,  GraphQLObjectType, GraphQLString  } from "graphql";


export const getPostType=
    new GraphQLObjectType({
        name:"getPost",
        fields:{
            content:{type:GraphQLString},
        }
    })
