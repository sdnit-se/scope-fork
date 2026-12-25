import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { useCallback } from 'react';
import { scope } from 'scope';

import { doneState, useSorry } from '@/records/useSave';
import { useSay } from '@/lists/useSay';

/** Takes back what a call did, or else the latest of what was done on this list. */
export const useTakeBack = (kind: string) => {
  const store = useStore();
  const sorry = useSorry();
  const say = useSay();

  return useCallback(
    async (call = store.get(doneState).at(-1)) => {
      if (call === undefined) return;
      store.set(doneState, (was) => was.filter((one) => one !== call));
      try {
        await scope.act('undo', { call });
        say(t`Undone`);
      } catch (error) {
        sorry(error, kind);
      }
    },
    [store, sorry, say, kind],
  );
};
