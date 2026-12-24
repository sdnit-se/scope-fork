import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';
import { ApolloProvider as ApolloProviderBase } from '@apollo/client/react';
import { type PropsWithChildren } from 'react';
import { of } from 'rxjs';

/**
 * For the screens that still ask the old program. Nobody answers there any more, so they get nothing, and the console names what they asked.
 * Move a screen by asking with `useFind`, `useTotal` and `useEdit` from `scope`. This goes when no screen needs it.
 */
const client = new ApolloClient({
  cache: new InMemoryCache(),
  link: new ApolloLink(({ operationName }) => {
    console.warn(`Not moved to the new server yet: ${operationName}`);

    return of({ data: null });
  }),
});

export const ApolloProvider = ({ children }: PropsWithChildren) => (
  <ApolloProviderBase client={client}>{children}</ApolloProviderBase>
);
