import { useStore } from 'jotai';
import { useCallback } from 'react';
import { Refused, scope } from 'scope';

import { see } from '@/records/seen';
import { type Made, making, useSorry, written } from '@/records/useSave';

/** Whether it is the call that was used, and not a value of the record that another one has. */
const isMade = (error: unknown) =>
  error instanceof Refused &&
  error.refusal.code === 'taken' &&
  !error.refusal.field;

/**
 * Makes records, all of them or none, and gives back whether they were made. The same ones once more are the same call, so whoever
 * presses again when no answer came has made them once. What was typed in between is written on what the first try made.
 */
export const useMake = () => {
  const store = useStore();
  const sorry = useSorry();

  return useCallback(
    async (...all: Made[]): Promise<boolean> => {
      try {
        await scope
          .call([{ do: 'change', with: { changes: all.map(making) } }], {
            id: all[all.length - 1]?.id,
          })
          .catch((error) => {
            if (!isMade(error)) throw error;
            const changes = all.map(({ kind, id, values = {} }) => ({
              kind,
              id,
              set: written(values),
            }));

            return scope.call([{ do: 'change', with: { changes } }]);
          });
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
