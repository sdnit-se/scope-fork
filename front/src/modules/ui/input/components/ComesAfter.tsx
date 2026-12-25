import { type ReactNode, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

type ComesAfterProps = {
  children: ReactNode;
  /** What stands in its place until it is there. It is as large, so that nothing moves under somebody who writes. */
  meanwhile: ReactNode;
};

/** What hangs on a box and is loaded after it, such as a calendar. Whoever writes in the box goes on, whether it comes or not. */
export const ComesAfter = ({ children, meanwhile }: ComesAfterProps) => (
  <ErrorBoundary fallback={meanwhile}>
    <Suspense fallback={meanwhile}>{children}</Suspense>
  </ErrorBoundary>
);
