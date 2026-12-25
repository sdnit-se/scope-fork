import { useStore } from 'jotai';
import { useCallback, useRef } from 'react';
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
 * presses again when no answer came has made them once. What was typed in between is written on what the first try made, and what was emptied
 * is emptied there.
 */
export const useMake = () => {
  const store = useStore();
  const sorry = useSorry();
  /** The fields that each was sent with, by its id. */
  const sent = useRef(new Map<string, Set<string>>());

  return useCallback(
    async (...all: Made[]): Promise<boolean> => {
      const before = new Map(sent.current);
      for (const { id, values = {} } of all)
        sent.current.set(
          id,
          new Set([...(before.get(id) ?? []), ...Object.keys(values)]),
        );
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
              set: {
                ...Object.fromEntries(
                  [...(before.get(id) ?? [])].map((name) => [name, null]),
                ),
                ...written(values),
              },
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
