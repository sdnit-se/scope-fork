import {
  atom,
  type createStore,
  useAtom,
  useAtomValue,
  useStore,
} from 'jotai';
import { useEffect } from 'react';
import {
  type Kind,
  type Linked,
  type Neighbours,
  scope,
  useAnswer,
  type Where,
} from 'scope';

import { type Came, cameFrom, useViews } from '@/lists/useList';
import { both, orderOf } from '@/lists/view';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { seen } from '@/records/seen';
import { type Row } from '@/records/values';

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

const NOWHERE: Neighbours = { count: 0, rests: [] };

const beside = (id: string, list: ReturnType<typeof asked>) =>
  scope.act('beside', { id, list }).then(({ answer }) => answer);

/** Which records stood beside the last one that was looked at, for when it leaves the list while its page is open. */
const stoodState = atom<(Neighbours & { id: string }) | null>(null);

/** Where a record stands in the list that the reader came from, for as long as somebody looks. */
export const useNeighbours = (kind: Kind, row: Row) => {
  const store = useStore();
  const came = useCame(kind);
  const ask = came && asked(came, row, Boolean(row.trashed_at));
  const { answer } = useAnswer(
    async () => {
      const now = ask ? await beside(row.id, ask) : NOWHERE;
      if (now.at && !row.trashed_at) store.set(stoodState, { ...now, id: row.id });

      return now;
    },
    JSON.stringify([row.id, ask]),
  );

  return { ...(answer ?? NOWHERE), name: came?.name, by: came?.by };
};

/** The records before and after it once, for a step from one to the next. */
export const neighbours = async (
  store: ReturnType<typeof createStore>,
  kind: string,
  id: string,
) => {
  const came = store.get(cameFrom(kind));
  if (came === null) return NOWHERE;
  const row = seen(store, id) ?? { id };
  const last = store.get(stoodState);
  const stood = last?.id === id ? last : undefined;
  // One that is thrown away on its page goes on where it stood, and not among all that is in the trash.
  if (stood && row.trashed_at) return stood;
  const now = await beside(id, asked(came, row, Boolean(row.trashed_at)));

  return now.at ? now : (stood ?? now);
};
