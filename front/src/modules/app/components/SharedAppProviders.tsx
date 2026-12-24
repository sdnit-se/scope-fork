import { type PropsWithChildren } from 'react';

import { BaseThemeProvider } from '@/ui/theme/components/BaseThemeProvider';

export const SharedAppProviders = ({ children }: PropsWithChildren) => (
  <BaseThemeProvider>{children}</BaseThemeProvider>
);
