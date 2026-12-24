import { matchPath } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { LazyRoute } from '@/app/components/LazyRoute';
import { type WorkspaceRouteObject } from '@/app/routing/types/WorkspaceRouteObject';
import { SettingsProtectedRouteWrapper } from '@/settings/components/SettingsProtectedRouteWrapper';
import { areas } from '~/areas/all';

export const SETTINGS = `/${AppPath.Settings}/`;

/** Whether an area shows the page there, even where the old program would look for a kind or a page of its own. */
export const isAreaPage = (pathname: string) =>
  areas.some(({ addresses = [] }) =>
    addresses.some(({ address }) => matchPath(address, pathname) !== null),
  );

/** The areas' pages, either those among the settings or all others. */
export const areaRoutes = (amongSettings: boolean): WorkspaceRouteObject[] =>
  areas
    .flatMap(({ addresses = [] }) => addresses)
    .filter(({ address }) => address.startsWith(SETTINGS) === amongSettings)
    .map(({ address, page: Page, may, beside, widens }) => {
      const page = (
        <LazyRoute>
          <Page />
        </LazyRoute>
      );

      return {
        path: amongSettings ? address.slice(SETTINGS.length) : address,
        element:
          may === undefined ? (
            page
          ) : (
            <SettingsProtectedRouteWrapper settingsPermission={may}>
              {page}
            </SettingsProtectedRouteWrapper>
          ),
        ...(beside === true && {
          handle: {
            workspaceSurfaces: ['main', 'side-panel'],
            isLocationExpandableFromSidePanel: widens === true,
          },
        }),
      };
    });
