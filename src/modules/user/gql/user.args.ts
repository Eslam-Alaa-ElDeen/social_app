import { GraphQLInt, GraphQLNonNull, GraphQLString } from "graphql";

export const getUserArgs = { id: { type: new GraphQLNonNull(GraphQLInt) } };

export const createUserArgs=
    {
        id:{type:GraphQLInt},
        age:{type:GraphQLInt},
        name:{type:GraphQLString}
    }