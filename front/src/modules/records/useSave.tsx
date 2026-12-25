import { t } from '@lingui/core/macro';
import { atom, useAtomValue, useStore } from 'jotai';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from 'react';
import { Refused, scope, sentence } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { Button } from 'twenty-ui/primitives/input';
import { v4 } from 'uuid';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { edit, see, seen } from '@/records/seen';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { keepEdit, keptEdits, type Unsaved } from '@/records/unsaved';
import { lookOf, type Values } from '@/records/values';
import { NavigationButton } from '@/ui/input/components/NavigationButton';
import { isStillIn } from '~/areas/signin/standing';

/** What somebody has done since they opened the list before them, the latest last, for Ctrl+Z to take back one by one: its call, or the calls of what was done in parts, the last first. */
export const doneState = atom<string[][]>([]);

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
        children: sentence(error),
        // It has what somebody wrote, so it stays until they have said what becomes of that, also when they looked away.
        ...(again && { duration: 0 }),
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
export const through = (store: Store, name: string, values: Values): Values => {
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
};

const FIRST_WAIT = 2_000;
const LONGEST_WAIT = 10_000;

const later = (ms: number) =>
  new Promise<void>((next) => {
    const go = () => {
      clearTimeout(wait);
      window.removeEventListener('online', go);
      next();
    };
    const wait = setTimeout(go, ms);
    window.addEventListener('online', go);
  });

/** The edits that wait for the server to answer again, and what says so. */
const waiting = new Set<string>();
let said: string | undefined;

/** Those that this page is sending. */
const underWay = new Set<string>();

/**
 * Sends an edit until the server has answered. What was typed stands on the screen meanwhile, and in the browser, and whoever typed it
 * is told that it waits. Gives back whether it was saved.
 */
const useSending = () => {
  const store = useStore();
  const sorry = useSorry();
  const { enqueueToast, closeToast } = useToast();

  return useCallback(
    async function send(one: Omit<Unsaved, 'at'>): Promise<boolean> {
      const { kind, id, values, made, saw, call } = one;
      const before = seen(store, id) ?? { id };
      const forget = keepEdit(store, {
        ...one,
        saw: Object.fromEntries(
          Object.keys(values)
            .filter((field) => field in saw || field in before)
            .map((field) => [field, (field in saw ? saw : before)[field]]),
        ),
      });
      const wait = (error: unknown) => {
        waiting.add(call);
        said ??= enqueueToast({
          status: 'warning',
          duration: 0,
          children: sentence(error),
          description: t`What you wrote is not saved yet. It is kept here, and is saved as soon as Scope answers.`,
        });
      };
      /** Says no more that anything waits, and gives back whether that was the last. */
      const answered = () => {
        if (!waiting.delete(call) || waiting.size > 0) return false;
        if (said !== undefined) closeToast(said);
        said = undefined;

        return true;
      };
      const sent = async (from: Values) => {
        const change = { kind, id, set: written(values), from: written(from) };
        for (let ms = FIRST_WAIT; ; ms = Math.min(2 * ms, LONGEST_WAIT)) {
          try {
            await scope.call(
              [
                {
                  do: 'change',
                  with: { changes: [...made.map(making), change] },
                },
              ],
              { id: call },
            );

            return;
          } catch (error) {
            const { code, field, record } =
              error instanceof Refused
                ? error.refusal
                : { code: 'busy', field: undefined, record: undefined };
            // The call was used, so an earlier try got through and only its answer was lost.
            if (code === 'taken' && !field && !record) return;
            if (code === 'busy') wait(error);
            // Somebody may have signed in anew in another tab.
            else if (code !== 'signed-out' || !(await isStillIn())) throw error;
            await later(ms);
          }
        }
      };

      underWay.add(call);
      try {
        await edit(store, kind, id, values, sent, saw);
        forget();
        store.set(doneState, (was) => [...was, [call]]);
        if (answered())
          enqueueToast({
            status: 'success',
            children: t`Scope answers again, and what you wrote is saved.`,
          });

        return true;
      } catch (error) {
        answered();
        const code = error instanceof Refused ? error.refusal.code : 'broken';
        // It waits in the browser until they have signed in again.
        if (code === 'signed-out') return false;
        forget();
        // What a colleague wrote is shown by now, so whoever saves theirs all the same has seen it.
        const again =
          code === 'moved'
            ? { ...one, saw: {}, call: v4() }
            : code === 'broken'
              ? one
              : undefined;
        sorry(error, kind, again && (() => void send(again)));

        return false;
      } finally {
        underWay.delete(call);
      }
    },
    [store, sorry, enqueueToast, closeToast],
  );
};

/** Sends what this person's earlier pages got no answer to, such as when their session ended, and says so. */
export const useSendKept = () => {
  const store = useStore();
  const send = useSending();
  const { enqueueToast } = useToast();
  // Whose they are is known a moment after the page has opened.
  const me = useAtomValue(currentWorkspaceMemberState.atom)?.id;

  useEffect(() => {
    const kept = keptEdits(store).filter(({ call }) => !underWay.has(call));
    if (kept.length === 0) return;
    void Promise.all(kept.map(({ at: _, ...one }) => send(one))).then((all) => {
      if (all.every(Boolean))
        enqueueToast({
          status: 'success',
          children: t`What you wrote last is saved now.`,
        });
    });
  }, [me, store, send, enqueueToast]);
};

const useSaving = () => {
  const store = useStore();
  const send = useSending();
  const draft = useContext(DraftContext);

  return useCallback(
    async ({ kind, id, values, made = [], saw = {} }: Saving) => {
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

      return send({ kind, id, values: next, made, saw, call: v4() });
    },
    [store, send, draft],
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
      const isSaved = await save({ kind, id, values, made, saw: before });
      // What was refused stands nowhere, and whoever corrects it begins with what stood there before.
      if (!isSaved)
        for (const field of Object.keys(values))
          saw.current = { ...saw.current, [field]: before[field] };

      return isSaved;
    },
    [store, kind, id, save],
  );
};
