import { type createStore, useAtomValue } from 'jotai';
import { scope, useAnswer, type Where } from 'scope';

import { cameFrom } from '@/lists/useList';

const PAGE = 2000;

type Ask = ReturnType<typeof asked>;

/** The list that the reader came from, with its order and what it tests, or else all of a kind with the newest first. */
const asked = (
  from: { where?: Where; order?: string[] } | null,
  kind: string,
  trashed = false,
) => ({
  kind,
  where: from?.where,
  order: from?.order ?? ['-made_at'],
  trashed,
});

const read = async (ask: Ask) => {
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
export const useNeighbours = (kind: string, id: string, isTrashed = false) => {
  const ask = asked(useAtomValue(cameFrom(kind)), kind, isTrashed);
  const { answer } = useAnswer(() => read(ask), JSON.stringify(ask));

  return beside(answer?.ids ?? [], id);
};

/** The same once, for a step from one to the next. */
export const neighbours = async (
  store: ReturnType<typeof createStore>,
  kind: string,
  id: string,
) => beside((await read(asked(store.get(cameFrom(kind)), kind))).ids, id);
