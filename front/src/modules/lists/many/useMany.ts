import { plural } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { useCallback } from 'react';
import { type Change, scope } from 'scope';

import { see } from '@/records/seen';
import { doneState, useSorry } from '@/records/useSave';
import { type Row, type Values } from '@/records/values';
import { type Target } from '@/lists/many/target';
import { picksIn } from '@/lists/useList';
import { both } from '@/lists/view';
import { useSay } from '@/lists/useSay';

const goneWords = (count: number) => plural(count, { one: '# record permanently deleted', other: '# records permanently deleted' });

/** Has something done to many records in one go, says how many there were, and offers to take it back. */
export const useMany = () => {
  const store = useStore();
  const say = useSay();
  const sorry = useSorry();

  const change = useCallback(
    async (target: Target, how: Pick<Change, 'set' | 'trash'>, words: (count: number) => string) => {
      const { kind, ids, where, place } = target;
      try {
        // All that fit in one go, also when they are thousands. Those that a colleague has thrown away or brought back meanwhile are not counted.
        const there = how.trash !== undefined && { field: 'trashed_at', empty: how.trash };
        const { id: call, answer } = await scope.change([{ kind, where: both(ids ? { field: 'id', is: ids } : where, there), ...how }]);
        if (ids && how.trash !== undefined) see(store, kind, ids.map((id): Row => ({ id, trashed_at: how.trash ? new Date().toISOString() : null })));
        store.set(doneState, (was) => [...was, call]);
        if (place) store.set(picksIn(place), { all: false, ids: [] });
        say(words(answer.touched), async () => {
          store.set(doneState, (was) => was.filter((one) => one !== call));
          try {
            await scope.act('undo', { call });
            if (ids && how.trash !== undefined) see(store, kind, ids.map((id): Row => ({ id, trashed_at: how.trash ? null : new Date().toISOString() })));
          } catch (error) {
            sorry(error, kind);
          }
        });
        return true;
      } catch (error) {
        sorry(error, kind);
        return false;
      }
    },
    [say, sorry, store],
  );

  return {
    set: (target: Target, set: Values) => change(target, { set }, (count) => plural(count, { one: '# record updated', other: '# records updated' })),
    trash: (target: Target) => change(target, { trash: true }, (count) => plural(count, { one: '# record deleted', other: '# records deleted' })),
    restore: (target: Target) => change(target, { trash: false }, (count) => plural(count, { one: '# record restored', other: '# records restored' })),
    /** Deletes them for good, with their history. A record on legal hold stops the hundred that it is in, and is named. */
    erase: async ({ kind, ids, where, place }: Target) => {
      const gone = new Set<string>();
      try {
        for (;;) {
          const next: string[] =
            ids?.filter((id) => !gone.has(id)).slice(0, 100) ??
            ((await scope.act('find', { kind, fields: [], where, trashed: true, limit: 100 })).answer.rows as Row[]).map(({ id }) => id);
          if (next.length === 0) break;
          await scope.call(next.map((id) => ({ do: 'erase', with: { id } })));
          next.forEach((id) => gone.add(id));
        }
        if (place) store.set(picksIn(place), { all: false, ids: [] });
        say(goneWords(gone.size));
        return true;
      } catch (error) {
        if (gone.size > 0) say(goneWords(gone.size));
        sorry(error, kind);
        return false;
      }
    },
  };
};
