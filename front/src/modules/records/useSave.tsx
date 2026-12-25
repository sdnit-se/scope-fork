import { t } from '@lingui/core/macro';
import { atom, useStore } from 'jotai';
import { createContext, useCallback, useContext, useRef } from 'react';
import { Refused, scope, sentence } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';
import { v4 } from 'uuid';

import { edit, see, seen } from '@/records/seen';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { lookOf, type Values } from '@/records/values';
import { NavigationButton } from '@/ui/input/components/NavigationButton';
import { word } from '~/areas/word';

/** The calls of what somebody has done since they opened the list before them, the latest last, for Ctrl+Z to take back one by one. */
export const doneState = atom<string[]>([]);

export type Made = { kind: string; id: string; values?: Values };

/**
 * A record that somebody is writing and that is on no server yet. What is saved on it stays in the browser, with the records
 * that were made for it on the way.
 */
export type Draft = { id: string; made: Made[] };

export const DraftContext = createContext<Draft | undefined>(undefined);

/** A new record, as `change` takes it. The id is chosen here, so that a second try never makes a second record. */
export const making = ({ kind, id, values = {} }: Made) => ({
  kind,
  id,
  make: true,
  set: written(values),
});

/** A link is shown with its name and written as its id. */
export const written = (values: Values): Values =>
  Object.fromEntries(
    Object.entries(values).map(([field, value]) => [
      field,
      typeof value === 'object' && value !== null && 'id' in value
        ? value.id
        : value,
    ]),
  );

/** Says why something was refused, with a way to the record that is in the way, or to try once more. */
export const useSorry = () => {
  const { enqueueToast, closeToast } = useToast();

  return useCallback(
    (error: unknown, kind?: string, again?: () => void) => {
      const { code, record } =
        error instanceof Refused
          ? error.refusal
          : { code: undefined, record: undefined };
      const toast = enqueueToast({
        status: 'error',
        children: word(sentence(error)),
        // Whoever wrote something reads this first, and may want it back.
        ...(again && { duration: 30_000 }),
        action: again ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              closeToast(toast);
              again();
            }}
          >
            {code === 'moved' ? t`Save my change` : t`Try again`}
          </Button>
        ) : (
          code === 'taken' &&
          record &&
          kind !== undefined && (
            <NavigationButton
              to={getAppPath(AppPath.RecordShowPage, {
                objectNameSingular: kind,
                objectRecordId: record,
              })}
              variant="ghost"
              size="sm"
            >
              {t`View existing record`}
            </NavigationButton>
          )
        ),
      });
    },
    [enqueueToast, closeToast],
  );
};

type Store = ReturnType<typeof useStore>;

/** A name that is worked out until somebody writes one is written in a field of its own. */
const through = (store: Store, name: string, values: Values): Values => {
  const kind = kindOf(store.get(kindsState), name);

  return Object.fromEntries(
    Object.entries(values).map(([field, value]) => {
      const one = fieldOf(kind, field);

      return [(one && lookOf(one).through) ?? field, value];
    }),
  );
};

export const same = (a: unknown, b: unknown) =>
  JSON.stringify(written({ x: a }).x ?? null) ===
  JSON.stringify(written({ x: b }).x ?? null);

type Saving = {
  kind: string;
  id: string;
  values: Values;
  /** Records that the values lead to and that are not there yet. They are made in the same call. */
  made?: Made[];
  /** What somebody had before them when they began to write, if that was not just now. */
  saw?: Values;
  /** The same for each try, so that it is done once also when only the answer was lost. */
  call?: string;
};

const useSaving = () => {
  const store = useStore();
  const sorry = useSorry();
  const draft = useContext(DraftContext);

  return useCallback(
    async function save(saving: Saving): Promise<boolean> {
      const { kind, id, values, made = [], saw = {}, call = v4() } = saving;
      if (draft?.id === id) {
        draft.made.push(...made);
        see(store, kind, [{ id, ...values }]);

        return true;
      }
      const before = seen(store, id) ?? { id };
      const next = Object.fromEntries(
        Object.entries(values).filter(
          ([field, value]) =>
            !same(value, before[field]) &&
            !(field in saw && same(value, saw[field])),
        ),
      );
      if (Object.keys(next).length === 0) return true;

      try {
        await edit(
          store,
          kind,
          id,
          next,
          (from) =>
            scope.call(
              [
                {
                  do: 'change',
                  with: {
                    changes: [
                      ...made.map(making),
                      { kind, id, set: written(next), from: written(from) },
                    ],
                  },
                },
              ],
              { id: call },
            ),
          saw,
        );
        store.set(doneState, (was) => [...was, call]);

        return true;
      } catch (error) {
        const code = error instanceof Refused ? error.refusal.code : 'busy';
        // What a colleague wrote is shown by now, so whoever saves theirs all the same has seen it.
        const again =
          code === 'moved'
            ? { ...saving, saw: undefined, call: undefined }
            : code === 'busy' || code === 'broken'
              ? { ...saving, call }
              : undefined;
        sorry(error, kind, again && (() => void save(again)));

        return false;
      }
    },
    [store, sorry, draft],
  );
};

/**
 * Saves fields of one record. They show at once, and go back with a sentence if they are refused or somebody else was
 * first. Records that they lead to and that are not there yet can be made in the same call. Gives back whether all that was
 * saved.
 */
export const useSave = () => {
  const store = useStore();
  const save = useSaving();

  return useCallback(
    (kind: string, id: string, values: Values, ...made: Made[]) =>
      save({ kind, id, values: through(store, kind, values), made }),
    [store, save],
  );
};

/**
 * The same for an input that somebody writes in for a while. What stood there when it was opened is what they have seen, whatever a
 * colleague has saved since, so that is not written over without a word.
 */
export const useInputSave = (kind: string | undefined, id: string) => {
  const store = useStore();
  const save = useSaving();
  const saw = useRef<Values>(seen(store, id) ?? {});

  return useCallback(
    async (given: Values, ...made: Made[]) => {
      if (kind === undefined) return false;
      const values = through(store, kind, given);
      const before = saw.current;
      saw.current = { ...before, ...values };

      return save({ kind, id, values, made, saw: before });
    },
    [store, kind, id, save],
  );
};
