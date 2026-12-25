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
 * The records that somebody has asked for in vain, by their ids, with the fields that each was sent with. It outlives the form, which goes when
 * they look meanwhile whether the record is there.
 */
const unanswered = new Map<string, Set<string>>();

export const isUnanswered = (id: string) => unanswered.has(id);

/** What was typed since is written on what the first try made, and what was emptied is emptied there. What it did not have yet is made. */
const madeBefore = ({ kind, id, values = {} }: Made) => {
  const sent = unanswered.get(id);
  if (!sent) return making({ kind, id, values });
  const emptied = Object.fromEntries([...sent].map((name) => [name, null]));

  return { kind, id, set: { ...emptied, ...written(values) } };
};

/**
 * Makes records, all of them or none, and gives back whether they were made. The same ones once more are the same call, so whoever
 * presses again when no answer came has made them once.
 */
export const useMake = () => {
  const store = useStore();
  const sorry = useSorry();

  return useCallback(
    async (...all: Made[]): Promise<boolean> => {
      const ask = (changes: object[], id?: string) =>
        scope.call([{ do: 'change', with: { changes } }], { id });
      try {
        await ask(all.map(making), all.at(-1)?.id).catch((error) => {
          if (isMade(error)) return ask(all.map(madeBefore));
          if (!(error instanceof Refused) || error.refusal.code === 'busy')
            for (const { id, values = {} } of all)
              unanswered.set(
                id,
                new Set([
                  ...(unanswered.get(id) ?? []),
                  ...Object.keys(values),
                ]),
              );
          throw error;
        });
      } catch (error) {
        sorry(error, all[0]?.kind);

        return false;
      }
      for (const { kind, id, values } of all) {
        unanswered.delete(id);
        see(store, kind, [{ id, ...values }]);
      }

      return true;
    },
    [store, sorry],
  );
};
