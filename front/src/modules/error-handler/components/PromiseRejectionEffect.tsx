import { useEffect } from 'react';

import { checkIfItsAViteStaleChunkLazyLoadingError } from '@/error-handler/utils/checkIfItsAViteStaleChunkLazyLoadingError';
import { getToastOptionsFromError } from '@/error-handler/utils/getToastOptionsFromError';
import { useToast } from 'twenty-ui/components/feedback';

/** Says what nobody else has caught, such as why something was refused. */
export const PromiseRejectionEffect = () => {
  const { enqueueToast } = useToast();

  useEffect(() => {
    const heard = ({ reason }: PromiseRejectionEvent) => {
      if (!(
        reason instanceof Error &&
        checkIfItsAViteStaleChunkLazyLoadingError(reason)
      ))
        enqueueToast(getToastOptionsFromError({ error: reason }));
    };
    window.addEventListener('unhandledrejection', heard);

    return () => window.removeEventListener('unhandledrejection', heard);
  }, [enqueueToast]);

  return null;
};
