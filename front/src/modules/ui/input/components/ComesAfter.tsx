import { type ReactNode, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

type ComesAfterProps = {
  children: ReactNode;
  /** What stands in its place until it is there. It is as large, so that nothing moves under somebody who writes. */
  meanwhile: ReactNode;
};

/** What hangs on a box and is loaded after it, such as a calendar. Whoever writes in the box goes on, whether it comes or not. */
export const ComesAfter = ({ children, meanwhile }: ComesAfterProps) => {
  const place = (
    <div
      style={{ display: 'contents' }}
      // Nothing in it can be pressed yet, and a press on it, such as the second of a double one, would take the keyboard out of the box.
      onMouseDown={(event) => event.preventDefault()}
    >
      {meanwhile}
    </div>
  );

  return (
    <ErrorBoundary fallback={place}>
      <Suspense fallback={place}>{children}</Suspense>
    </ErrorBoundary>
  );
};
