import { useStore } from 'jotai';
import { useCallback } from 'react';
import { scope } from 'scope';

import { see } from '@/records/seen';
import { type Made, making, useSorry } from '@/records/useSave';

/**
 * Makes records, all of them or none, and gives back whether they were made. The same ones once more are the same call, so whoever
 * presses again when no answer came has made them once.
 */
export const useMake = () => {
  const store = useStore();
  const sorry = useSorry();

  return useCallback(
    async (...all: Made[]): Promise<boolean> => {
      try {
        await scope.call(
          [{ do: 'change', with: { changes: all.map(making) } }],
          { id: all[all.length - 1]?.id },
        );
      } catch (error) {
        sorry(error, all[0]?.kind);

        return false;
      }
      for (const { kind, id, values } of all) {
        see(store, kind, [{ id, ...values }]);
      }

      return true;
    },
    [store, sorry],
  );
};
