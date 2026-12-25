import { t } from '@lingui/core/macro';
import { Refused } from 'scope';
import { type ToastOptions } from 'twenty-ui/components/feedback';

/** What to tell somebody whose wish came to nothing: the server's own sentence. */
export const getToastOptionsFromError = ({
  error,
  ...options
}: Omit<ToastOptions, 'status'> & { error: unknown }):
  ToastOptions | undefined =>
  error instanceof Error && error.name === 'AbortError'
    ? undefined
    : {
        ...options,
        status: 'error',
        children:
          options.children ??
          (error instanceof Refused
            ? error.message
            : t`An error occurred.`),
      };
