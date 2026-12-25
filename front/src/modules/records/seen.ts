import { type createStore, useAtomValue, useStore } from 'jotai';
import { useMemo, useState } from 'react';
import { type Find, type Kind, rowsAsStood, scope, useAnswer } from 'scope';
import { fastDeepEqual } from 'twenty-shared/utils';

import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { kindOf, kindsState } from '@/records/kinds';
import { askedFor, type Row, type Values } from '@/records/values';

type Store = ReturnType<typeof createStore>;

/** A record with edits that the server has not answered yet. */
type Edits = {
  /** What the server last said of it, and what stands over that meanwhile. */
  truth: ObjectRecord;
  typed: Values[];
  /** What has been saved since the first of them, and the one that is on its way. */
  saved: Values;
  turn: Promise<unknown>;
};

const edited = new Map<string, Edits>();

const place = (id: string) => recordStoreFamilyState.atomFamily(id);

export const seen = (store: Store, id: string) =>
  store.get(place(id)) as Row | null | undefined;

/**
 * A row as it stands on the screen: with what somebody has just typed, before the server has answered. The one that a page was given is without
 * it, and whoever opened that to look and left it would save the old value over the new one.
 */
export const useNow = (given: Row): Row => {
  const now = useAtomValue(place(given.id));

  return useMemo<Row>(() => ({ ...given, ...now }), [given, now]);
};

/** What each store has been given. */
const given = new WeakMap<Store, WeakSet<Row>>();

/**
 * Puts rows where cells read them, each under its id. A row keeps the fields that this answer did not ask for. One that goes on standing in a list
 * after it has gone, or that waits to be shown, is taken in once: it says nothing of what has been saved since.
 */
export const see = (store: Store, kind: string, rows: Row[]) => {
  const met = given.get(store) ?? new WeakSet();
  given.set(store, met);
  for (const row of rows) {
    if (met.has(row)) continue;
    met.add(row);
    const before = store.get(place(row.id));
    const edits = edited.get(row.id);
    if (edits !== undefined) edits.truth = { ...edits.truth, ...row };
    const now: ObjectRecord = Object.assign(
      { __typename: kind },
      before,
      row,
      ...(edits?.typed ?? []),
    );
    if (!fastDeepEqual(before, now)) store.set(place(row.id), now);
  }
};

/**
 * Shows values on a record at once and has them sent, after those that are on their way already. `send` is given the values
 * that stood there when this was typed: those of `saw`, or else what the server last said. If it fails, that is shown again.
 */
export const edit = (
  store: Store,
  kind: string,
  id: string,
  values: Values,
  send: (from: Values) => Promise<unknown>,
  saw: Values = {},
): Promise<void> => {
  const edits: Edits = edited.get(id) ?? {
    truth: store.get(place(id)) ?? { id, __typename: kind },
    typed: [],
    saved: {},
    turn: Promise.resolve(),
  };
  const { truth, saved } = edits;
  edited.set(id, edits);
  edits.typed.push(values);
  see(store, kind, [{ id }]);

  const turn = edits.turn.then(async () => {
    try {
      await send(
        Object.fromEntries(
          Object.keys(values)
            // What this window has not seen it cannot compare with.
            .filter((field) => field in truth || field in saw)
            .map((field) => [
              field,
              (field in saw
                ? saw
                : edits.saved[field] !== saved[field]
                  ? edits.saved
                  : truth)[field] ?? null,
            ]),
        ),
      );
      edits.truth = { ...edits.truth, ...values };
      edits.saved = { ...edits.saved, ...values };
    } finally {
      edits.typed = edits.typed.filter((one) => one !== values);
      if (edits.typed.length === 0) edited.delete(id);
      store.set(place(id), Object.assign({}, edits.truth, ...edits.typed));
    }
  });
  edits.turn = turn.catch(() => undefined);

  return turn;
};

const NONE: Row[] = [];
/** The answer to no question. It stands until the first real one comes, and says nothing of that. */
const UNASKED: Row[] = [];

export type Ask = Omit<Find, 'kind' | 'fields'> & { fields: string[] };

const questionOf = (kind: Kind, ask: Ask): Find => ({
  kind: kind.name,
  ...ask,
  fields: askedFor(kind, ask.fields),
});

const oneOf = (id: string, fields: string[]): Ask => ({
  fields: [...fields, 'trashed_at'],
  where: { field: 'id', is: id },
});

/** What the page of a record shows. */
export const fieldsOfPage = (kind: Kind) =>
  kind.fields.filter(({ type }) => type !== 'secret').map(({ name }) => name);

/** Asks for a record whose page somebody is about to open, so that it is there or on its way when they do. */
export const readAhead = (kind: Kind, id: string) =>
  scope
    .act('find', questionOf(kind, oneOf(id, fieldsOfPage(kind))))
    .catch(() => undefined);

/**
 * Rows of a kind that stay true until the screen closes, with what each field needs to be shown and edited. They are also
 * put where the cells read them. `rows` is empty until the first answer, and `sorry` says why there is none.
 */
export const useRows = (name: string, ask: Ask | undefined) => {
  const store = useStore();
  const kinds = useAtomValue(kindsState);
  const kind = kindOf(kinds, name);
  const question = kind && ask ? questionOf(kind, ask) : undefined;
  const { answer, sorry } = useAnswer(
    async () => {
      if (question === undefined)
        return { rows: UNASKED, rests: [] as string[] };
      const { answer } = await scope.act('find', question);

      return { rows: answer.rows as Row[], rests: answer.rests };
    },
    JSON.stringify(question ?? name),
    rowsAsStood,
    // A card that is drawn before its values are there has no height, and those below it would move twice.
    ({ rows }) => see(store, name, rows),
  );

  // Of a kind that is not theirs to see nobody is shown any, and there is nothing to wait for.
  const isHidden = ask !== undefined && kinds.length > 0 && kind === undefined;
  const rows = isHidden
    ? NONE
    : question === undefined || answer?.rows === UNASKED
      ? undefined
      : answer?.rows;
  return useMemo(() => ({ rows, sorry }), [rows, sorry]);
};

/** One record, also one in the trash. `row` is `null` when there is none that may be seen, and `undefined` until that is known. */
export const useRow = (kind: string, id: string, fields: string[]) => {
  const ask = oneOf(id, fields);
  const there = useRows(kind, ask);
  // The answer about the record before stands until this one's comes.
  const mine = there.rows?.filter((row) => row.id === id);
  const gone = there.rows !== undefined && there.rows.length === 0;
  const thrown = useRows(kind, gone ? { ...ask, trashed: true } : undefined);

  const now = gone
    ? thrown.rows === undefined
      ? undefined
      : (thrown.rows.find((row) => row.id === id) ?? null)
    : mine?.[0];
  // One that has just been thrown away stays as it was until the trash has it, or everything on its page would go and come again, with what
  // somebody types there lost.
  const [last, setLast] = useState(now);
  if (now !== undefined && now !== last) setLast(now);

  return {
    row: now ?? (now === undefined && last?.id === id ? last : now),
    sorry: there.sorry ?? thrown.sorry,
  };
};
