import { useStore } from 'jotai';
import { useCallback } from 'react';
import { type Change, scope } from 'scope';

import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { getLinkNavigationMenuItemComputedLink } from '@/navigation-menu-item/common/utils/getLinkNavigationMenuItemComputedLink';

type Item = Partial<NavigationMenuItem> & { id: string };

/** Which field of a menu entry holds what the screens call by these names. */
const FIELDS = {
  name: 'name',
  icon: 'icon',
  color: 'color',
  position: 'place',
  folderId: 'folder',
  userWorkspaceId: 'member',
} as const;

/** A menu entry, or what is new in one, as the server keeps it. */
export const written = (item: Partial<NavigationMenuItem>) => ({
  ...Object.fromEntries(
    Object.entries(FIELDS).flatMap(([from, to]) => {
      const value = item[from as keyof typeof FIELDS];

      return value === undefined ? [] : [[to, value]];
    }),
  ),
  ...(item.link !== undefined && {
    address: getLinkNavigationMenuItemComputedLink({ link: item.link }) || null,
  }),
  // It leads to a view, a record or a list.
  ...(item.viewId || item.record
    ? { target: item.viewId ?? item.record?.id }
    : item.kind && { kind: item.kind }),
});

/** What is other in an entry than it was, and that. An address is written in more ways than one, so it is not compared. */
const changeOf = (item: Item, was: Item): Pick<Change, 'set' | 'from'> => {
  const [now, before]: Record<string, unknown>[] = [
    written(item),
    written(was),
  ];
  const other = Object.keys(now).filter((key) => now[key] !== before[key]);

  return {
    set: Object.fromEntries(other.map((key) => [key, now[key]])),
    from: Object.fromEntries(
      other
        .filter((key) => key !== 'address')
        .map((key) => [key, before[key] ?? null]),
    ),
  };
};

/**
 * Changes the menu or one's favourites, all of it or nothing. It shows at once, and goes back if it is refused. What is in a folder goes
 * with it.
 */
export const useChangeMenu = () => {
  const store = useStore();

  return useCallback(
    async ({
      make = [],
      set = [],
      was = new Map(),
      gone: named = [],
      also = [],
    }: {
      make?: NavigationMenuItem[];
      set?: Item[];
      /** Those that are set as they were when somebody began, when that was a while ago. */
      was?: Map<string, Item>;
      gone?: string[];
      /** Something else that is saved with it or not at all, such as the pages that were arranged meanwhile. */
      also?: Change[];
    }) => {
      const { atom } = navigationMenuItemsState;
      const all = store.get(atom);
      const gone = all
        .filter(
          ({ id, folderId }) =>
            named.includes(id) || (folderId && named.includes(folderId)),
        )
        .map(({ id }) => id);
      const changes: Change[] = [
        ...make.map((item) => ({
          kind: 'entry',
          id: item.id,
          make: true,
          set: written(item),
        })),
        ...set.map((item) => {
          const before = was.get(item.id);

          return {
            kind: 'entry',
            id: item.id,
            ...(before ? changeOf(item, before) : { set: written(item) }),
          };
        }),
        ...gone.map((id) => ({ kind: 'entry', id, trash: true })),
        ...also,
      ];
      if (changes.length === 0) return;

      const news = new Map(set.map((item) => [item.id, item]));
      store.set(atom, [
        ...all
          .filter(({ id }) => !gone.includes(id))
          .map((item) => ({ ...item, ...news.get(item.id) })),
        ...make,
      ]);

      try {
        await scope.change(changes);
      } catch (error) {
        store.set(atom, all);
        throw error;
      }
    },
    [store],
  );
};
