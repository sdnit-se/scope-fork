import { useAtomValue } from 'jotai';
import { matchRoutes, useLocation, useSearchParams } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { useWorkspaceRouteObjects } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { RouteContextStoreProviderEffect } from '@/context-store/components/RouteContextStoreProviderEffect';
import { useIsSettingsPage } from '@/navigation/hooks/useIsSettingsPage';
import { lastVisitedViewPerObjectMetadataItemState } from '@/navigation/states/lastVisitedViewPerObjectMetadataItemState';
import { kindsState, many } from '@/records/kinds';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { viewsState } from '@/views/states/viewsState';
import { firstView } from '@/views/utils/firstView';
import { isAreaPage } from '~/areas/routes';
import { isMatchingLocation } from '~/utils/isMatchingLocation';

/** Tells the buttons and the menu where one is: at which kind, and at which view of it. */
export const RouteContextStoreProvider = () => {
  const location = useLocation();
  const params = matchRoutes(useWorkspaceRouteObjects(), location)?.at(
    -1,
  )?.params;
  const [search] = useSearchParams();
  const kinds = useAtomValue(kindsState);
  const all = useAtomStateValue(viewsState);
  const last = useAtomStateValue(lastVisitedViewPerObjectMetadataItemState);

  const isSettingsPage = useIsSettingsPage();
  const isRecordIndexPage = isMatchingLocation(
    location,
    AppPath.RecordIndexPage,
  );
  const isRecordShowPage = isMatchingLocation(location, AppPath.RecordShowPage);
  const isStandalonePage =
    isMatchingLocation(location, AppPath.PageLayoutPage) ||
    (!isRecordIndexPage &&
      !isRecordShowPage &&
      !isSettingsPage &&
      isAreaPage(location.pathname));
  if (
    !isRecordIndexPage &&
    !isRecordShowPage &&
    !isStandalonePage &&
    !isSettingsPage
  )
    return null;

  const kind = kinds.find(
    ({ name }) =>
      name === params?.objectNameSingular ||
      many(name) === params?.objectNamePlural,
  )?.name;
  const views = all.filter((view) => view.kind === kind);
  const view =
    views.find(({ id }) => id === search.get('viewId')) ??
    views.find(({ id }) => id === last?.[kind ?? '']) ??
    firstView(views, kind);

  return (
    <RouteContextStoreProviderEffect
      view={view}
      kind={kind}
      isRecordIndexPage={isRecordIndexPage}
      isRecordShowPage={isRecordShowPage}
      isStandalonePage={isStandalonePage}
      isSettingsPage={isSettingsPage}
    />
  );
};
