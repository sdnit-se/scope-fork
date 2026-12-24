import { type PropsWithChildren } from 'react';

import { ApolloProvider } from '@/apollo/components/ApolloProvider';
import { BaseThemeProvider } from '@/ui/theme/components/BaseThemeProvider';

export const SharedAppProviders = ({ children }: PropsWithChildren) => (
  <ApolloProvider>
    <BaseThemeProvider>{children}</BaseThemeProvider>
  </ApolloProvider>
);
