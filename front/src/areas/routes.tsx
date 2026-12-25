import { useAtomValue } from 'jotai';
import { type PropsWithChildren } from 'react';
import { matchPath } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { LazyRoute } from '@/app/components/LazyRoute';
import { type WorkspaceRouteObject } from '@/app/routing/types/WorkspaceRouteObject';
import { SettingsProtectedRouteWrapper } from '@/settings/components/SettingsProtectedRouteWrapper';
import { permissionFlagMapSelector } from '@/settings/roles/states/permissionFlagMapSelector';
import { kindOf, kindsState } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { areas } from '~/areas/all';
import { type Address } from '~/areas/area';
import { word } from '~/areas/word';
import { NotFound } from '~/pages/not-found/NotFound';

export const SETTINGS = `/${AppPath.Settings}/`;

/** Whether an area shows the page there, even where the old program would look for a kind or a page of its own. */
export const isAreaPage = (pathname: string) =>
  areas.some(({ addresses = [] }) =>
    addresses.some(({ address }) => matchPath(address, pathname) !== null),
  );

const isFor = ({ may, sees }: Pick<Address, 'may' | 'sees'>) =>
  (may === undefined || jotaiStore.get(permissionFlagMapSelector.atom)[may]) &&
  (sees === undefined || !!kindOf(jotaiStore.get(kindsState), sees));

/** Whether a menu leads there for whoever is signed in. Where no area has a page, it does. */
export const mayOpen = (address: string) => {
  const [pathname] = address.split(/[?#]/);
  const page = areas
    .flatMap(({ addresses = [] }) => addresses)
    .find(({ address }) => matchPath(address, pathname) !== null);

  return page === undefined || isFor(page);
};

/** The areas' pages that people go to by themselves, for those who may. */
export const namedPages = () =>
  areas
    .flatMap(({ addresses = [] }) => addresses)
    .flatMap(({ address, named, ...page }) =>
      named && isFor(page) ? [{ address, ...named }] : [],
    );

/** Whoever may not see what a page shows is told so in place of it. */
const Seen = ({ kind, children }: PropsWithChildren<{ kind: string }>) => {
  const kinds = useAtomValue(kindsState);

  return kinds.length === 0 || kindOf(kinds, kind) ? children : <NotFound />;
};

/** The areas' pages, either those among the settings or all others. */
export const areaRoutes = (amongSettings: boolean): WorkspaceRouteObject[] =>
  areas
    .flatMap(({ addresses = [] }) => addresses)
    .filter(({ address }) => address.startsWith(SETTINGS) === amongSettings)
    .map(({ address, page: Page, may, sees, beside, widens }) => {
      const loaded = (
        <LazyRoute>
          <Page />
        </LazyRoute>
      );
      const page =
        sees === undefined ? loaded : <Seen kind={sees}>{loaded}</Seen>;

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
        ...(beside !== undefined && {
          handle: {
            workspaceSurfaces: ['main', 'side-panel'],
            titleBeside: () => word(beside),
            isLocationExpandableFromSidePanel: widens === true,
          },
        }),
      };
    });
