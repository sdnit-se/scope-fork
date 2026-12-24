import { useAtomValue } from 'jotai';
import { scope, useAnswer } from 'scope';

import { cameFrom } from '@/lists/useList';

const PAGE = 2000;

/** The records before and after one, in the order and with the filter of the list that the reader came from. */
export const useNeighbours = (kind: string, id: string, isTrashed = false) => {
  const from = useAtomValue(cameFrom(kind));
  const ask = {
    kind,
    where: from?.where,
    order: from?.order ?? ['-made_at'],
    trashed: isTrashed,
  };
  const { answer } = useAnswer(async () => {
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
  }, JSON.stringify(ask));
  const ids = answer?.ids ?? [];
  const at = ids.indexOf(id);

  return {
    isKnown: answer !== undefined,
    /** Counted from one, and nothing when the list does not have it. */
    at: at + 1,
    count: ids.length,
    before: at < 0 ? undefined : (ids[at - 1] ?? ids.at(-1)),
    after: at < 0 ? undefined : (ids[at + 1] ?? ids[0]),
  };
};
