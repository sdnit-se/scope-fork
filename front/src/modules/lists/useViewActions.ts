import { t } from '@lingui/core/macro';
import { useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { scope } from 'scope';
import { v4 } from 'uuid';

import { useSay } from '@/lists/useSay';
import { useMake } from '@/records/useMake';
import { useSave, useSorry } from '@/records/useSave';
import { type List } from '@/lists/useList';
import { type View } from '@/lists/view';

/** Making, naming and removing the views of a list, and going to another. */
export const useViewActions = ({ kind, view, views, tryOut }: List) => {
  const make = useMake();
  const save = useSave();
  const sorry = useSorry();
  const say = useSay();
  const navigate = useNavigate();
  const [, setSearch] = useSearchParams();

  const show = useCallback(
    (id: string) =>
      setSearch((was) => {
        const next = new URLSearchParams();
        // A page beside the list stays, and what somebody has tried in the view before does not.
        for (const [name, value] of was) if (name === 'panel') next.set(name, value);
        next.set('viewId', id);
        return next;
      }),
    [setSearch],
  );

  return {
    show,
    /** A view of what is on the screen now, for oneself unless it is for everybody. */
    make: async ({ name, icon, isShared, looks, groups }: { name: string; icon: string | null; isShared: boolean } & Pick<View, 'looks' | 'groups'>) => {
      const id = v4();
      const values = { name, icon, looks, groups, columns: view.columns, ask: { ...view.ask, kind: kind.name }, place: views.length, ...(!isShared && { owner: { id: 'me', name: null } }) };
      if (!(await make({ kind: 'view', id, values }))) return;
      tryOut({ where: undefined, order: undefined });
      show(id);
    },
    rename: (id: string, change: Partial<Pick<View, 'name' | 'icon'>>) => void save('view', id, change),
    share: (id: string, isShared: boolean) => save('view', id, { owner: isShared ? null : { id: 'me', name: null } }),
    arrange: async (ids: string[]) => {
      await scope.change(ids.filter((id) => !id.startsWith('all.')).map((id, place) => ({ kind: 'view', id, set: { place } }))).catch(sorry);
    },
    /** What would be without it if the view went: lists for mailings, places in the menu, blocks on pages. */
    uses: async (id: string) => {
      const [lists, entries, pages] = await Promise.all([
        scope.act('find', { kind: 'list', fields: ['name'], where: { field: 'view', is: id } }).then(({ answer }) => answer.rows as { name: string }[]).catch(() => []),
        scope.act('find', { kind: 'entry', fields: ['name'], where: { field: 'target', is: id } }).then(({ answer }) => answer.rows as { name: string | null }[]).catch(() => []),
        scope.act('find', { kind: 'page', fields: ['name', 'layout'], limit: 2000 }).then(({ answer }) => (answer.rows as { name: string; layout: unknown }[]).filter(({ layout }) => JSON.stringify(layout).includes(id))).catch(() => []),
      ]);
      return [
        ...lists.map(({ name }) => t`The mailing list ${name}`),
        ...(entries.length > 0 ? [t`The menu`] : []),
        ...pages.map(({ name }) => t`The page ${name}`),
      ];
    },
    remove: async (id: string) => {
      try {
        const { id: call } = await scope.change([{ kind: 'view', id, trash: true }]);
        const next = views.find((one) => one.id !== id);
        if (id === view.id && next) show(next.id);
        else if (id === view.id) navigate({ search: '' });
        say(t`View deleted`, () => scope.act('undo', { call }).catch((error) => sorry(error)));
      } catch (error) {
        sorry(error);
      }
    },
  };
};
