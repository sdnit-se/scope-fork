import { useStore } from 'jotai';
import { useCallback } from 'react';
import { type Change, scope } from 'scope';

import { metadataStoreState } from '@/metadata-store/states/metadataStoreState';
import { getLinkNavigationMenuItemComputedLink } from '@/navigation-menu-item/common/utils/getLinkNavigationMenuItemComputedLink';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { NavigationMenuItemType } from 'twenty-shared/types';

type Item = Partial<NavigationMenuItem> & { id: string };

/** Which field of a menu entry holds what the screens call by these names. */
const FIELDS = {
  name: 'name',
  icon: 'icon',
  color: 'color',
  position: 'place',
  folderId: 'folder',
  userWorkspaceId: 'member',
  viewId: 'target',
  targetRecordId: 'target',
} as const;

/** A menu entry, or what is new in one, as the server keeps it. */
export const written = (item: Partial<NavigationMenuItem>) => ({
  ...Object.fromEntries(
    Object.entries(FIELDS).flatMap(([from, to]) => {
      const value = item[from as keyof typeof FIELDS];

      // Of the two that can lead somewhere only one does.
      return value === undefined || (value === null && to === 'target')
        ? []
        : [[to, value]];
    }),
  ),
  ...(item.link !== undefined && {
    address: getLinkNavigationMenuItemComputedLink({ link: item.link }) || null,
  }),
  ...(item.type === NavigationMenuItemType.OBJECT && {
    kind: item.targetObjectMetadataId,
  }),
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
      make?: Item[];
      set?: Item[];
      /** Those that are set as they were when somebody began, when that was a while ago. */
      was?: Map<string, Item>;
      gone?: string[];
      /** Something else that is saved with it or not at all, such as the pages that were arranged meanwhile. */
      also?: Change[];
    }) => {
      const atom = metadataStoreState.atomFamily('navigationMenuItems');
      const before = store.get(atom);
      const all = before.current as NavigationMenuItem[];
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
      store.set(atom, {
        ...before,
        current: [
          ...all
            .filter(({ id }) => !gone.includes(id))
            .map((item) => ({ ...item, ...news.get(item.id) })),
          ...make,
        ],
      });

      try {
        await scope.change(changes);
      } catch (error) {
        store.set(atom, before);
        throw error;
      }
    },
    [store],
  );
};
