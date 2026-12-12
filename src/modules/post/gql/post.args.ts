import { GraphQLID, GraphQLInt, GraphQLNonNull} from "graphql";

export const getPostArgs = { id: { type: new GraphQLNonNull(GraphQLID) } };
