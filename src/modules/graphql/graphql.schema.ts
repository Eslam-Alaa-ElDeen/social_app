import {  GraphQLObjectType, GraphQLSchema } from 'graphql';
import { userFieldsInstanceGQL } from '../user/gql/user.fields.js';
import { postFieldsInstanceGQL } from '../post/gql/post.fields.js';


export const schema_gql=new GraphQLSchema({
    query:new GraphQLObjectType({
        name:"hi",
        fields:{
            ...userFieldsInstanceGQL.query(),
            ...postFieldsInstanceGQL.query()
        }
    }),
    mutation:new GraphQLObjectType({
        name:"create",
        fields:{
            ...userFieldsInstanceGQL.mutation()
        }
    })
})