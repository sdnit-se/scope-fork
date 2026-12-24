import { type createStore, useAtom, useAtomValue } from 'jotai';
import { useEffect } from 'react';
import { type Kind, type Linked, scope, useAnswer, type Where } from 'scope';

import { type Came, cameFrom, useViews } from '@/lists/useList';
import { both, orderOf } from '@/lists/view';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { seen } from '@/records/seen';
import { type Row } from '@/records/values';

const PAGE = 2000;

/** The view that the reader has last seen a kind in, or the first one, for a record that they came to in another way. */
const useCame = (kind: Kind) => {
  const [came, setCame] = useAtom(cameFrom(kind.name));
  const views = useViews(came === null ? kind : undefined);
  const last = useAtomValue(lastVisitedViewPerObjectMetadataItemState.atom)?.[
    kind.name
  ];
  const view = views?.find(({ id }) => id === last) ?? views?.[0];

  useEffect(() => {
    if (came !== null || view === undefined) return;
    setCame({
      kind: kind.name,
      where: view.ask.where,
      order: orderOf(kind, view.ask.order),
      name: view.name,
      by: view.looks === 'calendar' ? undefined : view.groups?.by,
    });
  }, [came, view, kind, setCame]);

  return came;
};

/** The records of the list that stand in the same group as this one, or all of them where it has no groups. */
const asked = ({ kind, where, order, by }: Came, row: Row, trashed = false) => {
  const value = by === undefined ? undefined : row[by];
  const group: Where | undefined =
    value === undefined || Array.isArray(value)
      ? undefined
      : value === null
        ? { field: by, empty: true }
        : { field: by, is: (value as Linked).id ?? value };

  return { kind, where: both(where, group), order, trashed };
};

const read = async (ask: ReturnType<typeof asked>) => {
  const ids: string[] = [];
  for (;;) {
    const { answer } = await scope.act('find', {
      ...ask,
      fields: [],
      limit: PAGE,
      after: ids.at(-1),
    });
    const rows = answer.rows as { id: string }[];
    ids.push(...rows.map(({ id }) => id));
    if (rows.length < PAGE) return { ids, rests: answer.rests };
  }
};

const beside = (ids: string[], id: string) => {
  const at = ids.indexOf(id);

  return {
    /** Counted from one, and nothing when the list does not have it. */
    at: at + 1,
    count: ids.length,
    before: at < 0 ? undefined : (ids[at - 1] ?? ids.at(-1)),
    after: at < 0 ? undefined : (ids[at + 1] ?? ids[0]),
  };
};

/** Where a record stands in the list that the reader came from, for as long as somebody looks. */
export const useNeighbours = (kind: Kind, row: Row) => {
  const came = useCame(kind);
  const ask = came && asked(came, row, Boolean(row.trashed_at));
  const { answer } = useAnswer(
    async () => (ask ? read(ask) : { ids: [], rests: [] }),
    JSON.stringify(ask),
  );

  return {
    ...beside(answer?.ids ?? [], row.id),
    name: came?.name,
    by: came?.by,
  };
};

/** The records before and after it once, for a step from one to the next. */
export const neighbours = async (
  store: ReturnType<typeof createStore>,
  kind: string,
  id: string,
) => {
  const came = store.get(cameFrom(kind));

  return came === null
    ? { before: undefined, after: undefined }
    : beside((await read(asked(came, seen(store, id) ?? { id }))).ids, id);
};
