import { t } from '@lingui/core/macro';
import { useAtomValue } from 'jotai';
import { useCallback } from 'react';
import { type Kind } from 'scope';
import { NavigationMenuItemType } from 'twenty-shared/types';
import { type ThemeColor } from 'twenty-ui/theme';

import { FOLDER_ICON_DEFAULT } from '@/navigation-menu-item/common/constants/FolderIconDefault';
import { DEFAULT_NAVIGATION_MENU_ITEM_COLOR_FOLDER } from '@/navigation-menu-item/common/constants/NavigationMenuItemDefaultColorFolder';
import { DEFAULT_NAVIGATION_MENU_ITEM_COLOR_LINK } from '@/navigation-menu-item/common/constants/NavigationMenuItemDefaultColorLink';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { getLinkNavigationMenuItemComputedLink } from '@/navigation-menu-item/common/utils/getLinkNavigationMenuItemComputedLink';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { colorOf } from '@/records/KindIcon';
import { kindOf, kindsState, many, pageOf } from '@/records/kinds';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { viewsState } from '@/views/states/viewsState';
import { type View } from '@/views/types/View';
import { firstView } from '@/views/utils/firstView';
import { mayOpen } from '~/areas/routes';
import { word } from '~/areas/word';

/** What one sees of a line in the menu, and where it leads. */
export type Shown = {
  label: string;
  /** What kind of record a view or a record is, in grey beside its name. */
  kindWords?: string;
  /** Empty for a folder, which is opened where it is. */
  to: string;
  icon: string;
  color: ThemeColor;
  kind?: Kind;
  view?: View;
};

type Among = {
  kinds: Kind[];
  views: View[];
  /** The view that somebody had open last, by the kind. */
  last?: Record<string, string> | null;
};

const listOf = (kind: Kind, view: string | undefined) =>
  `/objects/${many(kind.name)}${view ? `?viewId=${view}` : ''}`;

/** Nothing for a line that leads to what is closed to whoever looks, or is gone. */
export const shownAs = (
  item: NavigationMenuItem,
  { kinds, views, last }: Among,
): Shown | undefined => {
  const color = item.color as ThemeColor | null | undefined;
  if (item.type === NavigationMenuItemType.FOLDER)
    return {
      // Those that came with the program have English names.
      label: item.name ? word(item.name) : t`Folder`,
      to: '',
      icon: item.icon ?? FOLDER_ICON_DEFAULT,
      color: color ?? DEFAULT_NAVIGATION_MENU_ITEM_COLOR_FOLDER,
    };
  if (item.type === NavigationMenuItemType.LINK) {
    const to = getLinkNavigationMenuItemComputedLink(item);
    return to.startsWith('/') && !mayOpen(to)
      ? undefined
      : {
          label: item.name || item.link?.trim() || t`Link`,
          to,
          icon: item.icon ?? 'IconLink',
          color: color ?? DEFAULT_NAVIGATION_MENU_ITEM_COLOR_LINK,
        };
  }
  const view = views.find(({ id }) => id === item.viewId);
  const kind = kindOf(kinds, view?.kind ?? item.kind);
  if (!kind) return;
  const icon = kind.icon ?? '';
  const beside = (label: string, words: string) => ({
    label,
    kindWords: word(words) === label ? undefined : word(words),
  });
  if (view)
    return {
      ...beside(word(view.name), kind.words),
      to: listOf(kind, view.id),
      icon,
      color: colorOf(kind),
      kind,
      view,
    };
  if (item.type === NavigationMenuItemType.OBJECT)
    return {
      label: word(kind.words),
      to: listOf(
        kind,
        views.find(({ id }) => id === last?.[kind.name])?.id ??
          firstView(views, kind.name)?.id,
      ),
      icon,
      color: color ?? colorOf(kind),
      kind,
    };

  return item.record
    ? {
        ...beside(item.record.name, kind.single ?? kind.words),
        to: pageOf(kind.name, item.record.id),
        icon,
        color: colorOf(kind),
        kind,
      }
    : undefined;
};

/** `shownAs` for whoever is signed in. */
export const useShown = () => {
  const kinds = useAtomValue(kindsState);
  const views = useAtomStateValue(viewsState);
  const last = useAtomStateValue(lastVisitedViewPerObjectMetadataItemState);

  return useCallback(
    (item: NavigationMenuItem) => shownAs(item, { kinds, views, last }),
    [kinds, views, last],
  );
};

/** Where a list is, in the view that somebody had open last. An address without one follows what they open in another tab. */
export const useListAddress = (kind: string) =>
  useShown()({
    id: kind,
    type: NavigationMenuItemType.OBJECT,
    position: 0,
    kind,
  })?.to ?? '';
