import { t } from '@lingui/core/macro';
import { useEffect } from 'react';
import { whenMissed } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';

/** Tells whoever has pressed a row just as it moved, and writes on, that this goes nowhere. */
export const Missed = () => {
  const { enqueueToast } = useToast();
  useEffect(
    () =>
      whenMissed(() =>
        enqueueToast({
          status: 'warning',
          children: t`What you type is not saved anywhere`,
          description: t`The row moved just as you pressed it. Press it again.`,
        }),
      ),
    [enqueueToast],
  );

  return null;
};
