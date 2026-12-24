import { t } from '@lingui/core/macro';
import { useCallback } from 'react';
import { useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';

/** Says that something was done, with a button that takes it back. */
export const useSay = () => {
  const { enqueueToast } = useToast();
  return useCallback(
    (text: string, takeBack?: () => unknown) =>
      enqueueToast({
        status: 'success',
        children: text,
        action: takeBack && (
          <Button variant="ghost" size="sm" onClick={() => void takeBack()}>
            {t`Undo`}
          </Button>
        ),
      }),
    [enqueueToast],
  );
};
