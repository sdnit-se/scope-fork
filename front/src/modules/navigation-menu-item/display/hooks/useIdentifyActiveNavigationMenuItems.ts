import { useAtomValue } from 'jotai';
import { useMemo } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { NavigationMenuItemType } from 'twenty-shared/types';

import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { contextStoreCurrentViewIdComponentState } from '@/context-store/states/contextStoreCurrentViewIdComponentState';
import { lastClickedNavigationMenuItemIdState } from '@/navigation-menu-item/common/states/lastClickedNavigationMenuItemIdState';
import { navigationMenuItemsState } from '@/navigation-menu-item/common/states/navigationMenuItemsState';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { isLinkNavigationMenuItemActive } from '@/navigation-menu-item/display/link/utils/isLinkNavigationMenuItemActive';
import { useShown } from '@/navigation-menu-item/display/shown';
import { kindsState, many } from '@/records/kinds';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

/** Which lines lead to where one is, and the kind that one is at when none of them does. */
export const useIdentifyActiveNavigationMenuItems = () => {
  const items = useAtomStateValue(navigationMenuItemsState);
  const clicked = useAtomStateValue(lastClickedNavigationMenuItemIdState);
  const kinds = useAtomValue(kindsState);
  const shown = useShown();
  const { pathname, search } = useLocation();
  const { objectNamePlural, objectNameSingular } = useParams();
  const viewId = useAtomComponentStateValue(
    contextStoreCurrentViewIdComponentState,
    MAIN_CONTEXT_STORE_INSTANCE_ID,
  );

  return useMemo(() => {
    const kind = kinds.find(
      ({ name }) =>
        name === objectNameSingular || many(name) === objectNamePlural,
    );
    const isAtRecord = kind !== undefined && objectNameSingular !== undefined;
    const idsOf = (
      type: NavigationMenuItemType,
      leadsHere: (item: NavigationMenuItem) => boolean,
    ) =>
      items
        .filter((item) => item.type === type && leadsHere(item))
        .map(({ id }) => id);

    // Of several that lead here it is the one that was clicked, also at a record of its list.
    const last = items.find(({ id }) => id === clicked);
    const there = last && shown(last);
    const isThere =
      there?.to === pathname + search || (isAtRecord && there?.kind === kind);
    if (last && isThere)
      return {
        activeNavigationMenuItemIds: [last.id],
        kindForOpenedSection: undefined,
      };

    const links = idsOf(NavigationMenuItemType.LINK, (item) =>
      isLinkNavigationMenuItemActive({
        computedLink: shown(item)?.to ?? '',
        location: { pathname, search },
      }),
    );
    const lists = idsOf(
      NavigationMenuItemType.OBJECT,
      (item) => item.kind === kind?.name,
    );
    const activeNavigationMenuItemIds = isAtRecord
      ? [
          ...idsOf(
            NavigationMenuItemType.RECORD,
            (item) => shown(item)?.to === pathname,
          ),
          ...links,
          ...lists,
        ]
      : ([
          idsOf(
            NavigationMenuItemType.VIEW,
            (item) => viewId !== undefined && item.viewId === viewId,
          ),
          links,
          lists,
        ].find((ids) => ids.length > 0) ?? []);

    return {
      activeNavigationMenuItemIds,
      kindForOpenedSection:
        activeNavigationMenuItemIds.length === 0 ? kind?.name : undefined,
    };
  }, [
    items,
    clicked,
    kinds,
    shown,
    pathname,
    search,
    objectNamePlural,
    objectNameSingular,
    viewId,
  ]);
};
