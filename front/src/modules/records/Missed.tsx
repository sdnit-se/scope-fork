import { t } from '@lingui/core/macro';
import { useEffect } from 'react';
import { whenMissed } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';

import { whenDropped } from '@/records/keepTyped';

/** Tells whoever writes that this goes nowhere: they have pressed a row just as it moved, or gone on before the box for it had come. */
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
  useEffect(
    () =>
      whenDropped((letters) =>
        enqueueToast({
          status: 'error',
          children: t`What you typed is not saved, since its field had not come. You can copy it from here:`,
          description: letters,
          duration: 0,
        }),
      ),
    [enqueueToast],
  );

  return null;
};
