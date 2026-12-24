import { useStore } from 'jotai';
import { useCallback } from 'react';
import { scope } from 'scope';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { takenAwayState } from '@/navigation-menu-item/menu-choice/states/takenAwayState';

/** Takes these shared entries away for oneself, and puts the others back. */
export const useTakeAway = () => {
  const store = useStore();

  return useCallback(
    async (ids: string[]) => {
      const me = store.get(currentWorkspaceMemberState.atom);
      const before = store.get(takenAwayState.atom);
      const id = before.id ?? crypto.randomUUID();
      store.set(takenAwayState.atom, { id, ids });

      try {
        await (before.id === undefined
          ? scope.make('entry', { member: me?.id, takes_away: ids }, id)
          : scope.set('entry', id, { takes_away: ids }));
      } catch (error) {
        store.set(takenAwayState.atom, before);
        throw error;
      }
    },
    [store],
  );
};
