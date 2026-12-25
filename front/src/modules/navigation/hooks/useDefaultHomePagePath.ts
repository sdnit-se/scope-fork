import { useAtomValue } from 'jotai';
import {
  AppPath,
  NavigationMenuItemType,
  SettingsPath,
} from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { useIsMobile } from 'twenty-ui/utilities';

import { useNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useNavigationMenuItems';
import { shownAs } from '@/navigation-menu-item/display/shown';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { isInner, kindsState } from '@/records/kinds';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { viewsState } from '@/views/states/viewsState';

/** Where somebody begins: at the first list of their menu, or on a phone at the menu itself. */
export const useDefaultHomePagePath = () => {
  const isMobile = useIsMobile();
  const kinds = useAtomValue(kindsState).filter(({ name }) => !isInner(name));
  const views = useAtomStateValue(viewsState);
  const last = useAtomStateValue(lastVisitedViewPerObjectMetadataItemState);
  const { inOrder } = useNavigationMenuItems('workspace');

  // Their own profile is the one page that somebody always has.
  if (kinds.length === 0)
    return { defaultHomePagePath: getSettingsPath(SettingsPath.ProfilePage) };
  if (isMobile) return { defaultHomePagePath: AppPath.Home };
  const ways = [
    ...inOrder.filter(({ type }) => type !== NavigationMenuItemType.LINK),
    ...kinds.map(({ name }) => ({
      id: name,
      type: NavigationMenuItemType.OBJECT,
      position: 0,
      kind: name,
    })),
  ].flatMap((item) => shownAs(item, { kinds, views, last })?.to || []);

  return { defaultHomePagePath: ways[0] };
};
