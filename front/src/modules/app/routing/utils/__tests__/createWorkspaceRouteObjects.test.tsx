import { AppPath } from 'twenty-shared/types';
import { isValidElement, type ReactElement } from 'react';
import { createMemoryRouter, matchRoutes } from 'react-router-dom';

import { getWorkspaceRouteObjectsForSurface } from '@/app/routing/utils/getWorkspaceRouteObjectsForSurface';
import { createWorkspaceRouteObjects } from '@/app/routing/utils/createWorkspaceRouteObjects';
import {
  isWorkspaceLocationAvailableOnSurface,
  isWorkspaceLocationExpandableFromSidePanel,
} from '@/app/routing/utils/isWorkspaceLocationAvailableOnSurface';
import { SettingsProtectedRouteWrapper } from '@/settings/components/SettingsProtectedRouteWrapper';
import { isAreaPage } from '~/areas/routes';

const SETTINGS_ROOT_PATH = AppPath.SettingsCatchAll.replace('/*', '');

describe('workspace route objects', () => {
  it('does not leak generated route IDs into the shared registry', () => {
    const collectRouteIds = (
      routes: ReturnType<typeof createWorkspaceRouteObjects>,
    ): string[] =>
      routes.flatMap((route) => [
        ...(route.id === undefined ? [] : [route.id]),
        ...collectRouteIds(route.children ?? []),
      ]);

    expect(collectRouteIds(createWorkspaceRouteObjects({}))).toEqual([]);
  });

  it('can be embedded in a data router without route id collisions', () => {
    const router = createMemoryRouter([
      { children: createWorkspaceRouteObjects({}) },
    ]);

    router.dispose();
  });

  it('shares one route definition while exposing only verified panel pages', () => {
    const routeObjects = createWorkspaceRouteObjects({});
    const mainRoutes = getWorkspaceRouteObjectsForSurface(routeObjects, 'main');
    const panelRoutes = getWorkspaceRouteObjectsForSurface(
      routeObjects,
      'side-panel',
    );

    // An area says itself which of its pages can be opened there.
    expect(
      panelRoutes
        .map(({ path = '' }) => path)
        .filter((path) => !isAreaPage(path)),
    ).toEqual([
      AppPath.RecordIndexPage,
      AppPath.RecordShowPage,
      SETTINGS_ROOT_PATH,
    ]);

    expect(mainRoutes.map(({ path }) => path)).toEqual(
      expect.arrayContaining(panelRoutes.map(({ path }) => path)),
    );

    expect(panelRoutes).not.toContainEqual(
      expect.objectContaining({ path: AppPath.PageLayoutPage }),
    );
  });

  it('hosts a page in the main area only, sub-pages included', () => {
    const routeObjects = createWorkspaceRouteObjects({});
    const matchedPath = (surface: 'main' | 'side-panel', pathname: string) =>
      matchRoutes(
        getWorkspaceRouteObjectsForSurface(routeObjects, surface),
        pathname,
      )?.at(-1)?.route.path;

    expect(matchedPath('main', '/shebang/kontakter/7')).toBe('/shebang/*');
    expect(matchedPath('side-panel', '/shebang/kontakter')).toBeUndefined();
  });

  it('preserves settings guards while recursively filtering their leaves', () => {
    const routeObjects = createWorkspaceRouteObjects({});
    const mainRoutes = getWorkspaceRouteObjectsForSurface(routeObjects, 'main');
    const panelRoutes = getWorkspaceRouteObjectsForSurface(
      routeObjects,
      'side-panel',
    );
    const objectSettingsMatches = matchRoutes(
      panelRoutes,
      '/settings/objects/companies',
    );
    const settingsGuardMatch = objectSettingsMatches?.find(
      ({ route }) => route.path === undefined,
    );

    expect(objectSettingsMatches).not.toBeNull();
    expect(isValidElement(settingsGuardMatch?.route.element)).toBe(true);
    expect((settingsGuardMatch?.route.element as ReactElement).type).toBe(
      SettingsProtectedRouteWrapper,
    );
    expect(matchRoutes(panelRoutes, '/settings/billing')).toBeNull();
    expect(matchRoutes(mainRoutes, '/settings/billing')).not.toBeNull();
  });

  it.each([
    '/settings/objects',
    '/settings/objects/companies',
    '/settings/objects/companies/name',
    '/settings/members#roles',
    '/settings/members/roles/role-id',
  ])('hosts the complementary settings leaf %s', (path) => {
    expect(
      isWorkspaceLocationAvailableOnSurface(
        createWorkspaceRouteObjects({}),
        'side-panel',
        path,
      ),
    ).toBe(true);
  });

  it.each([
    '/settings',
    '/settings/',
    '/settings/profile',
    '/settings/billing',
    '/settings/api-webhooks/graphql',
    '/settings/admin-panel',
    '/settings/not-a-real-page',
  ])('keeps the unsupported settings leaf %s on main', (path) => {
    expect(
      isWorkspaceLocationAvailableOnSurface(
        createWorkspaceRouteObjects({ isAdminPageEnabled: true }),
        'side-panel',
        path,
      ),
    ).toBe(false);
  });

  it.each([
    '/objects/companies?viewId=companies-view',
    '/settings/objects',
    '/settings/objects/overview',
    '/settings/members',
    '/settings/members#team',
    '/settings/members#roles',
  ])('allows the stateless panel route %s to expand', (path) => {
    expect(
      isWorkspaceLocationExpandableFromSidePanel(
        createWorkspaceRouteObjects({}),
        path,
      ),
    ).toBe(true);
  });

  it.each([
    '/object/person/record-id#timeline',
    '/settings/members#invite',
    '/settings/objects/new',
    '/settings/objects/companies',
    '/settings/objects/companies/new-field/select',
    '/settings/objects/companies/new-field/configure',
    '/settings/objects/companies/new-index',
    '/settings/objects/companies/name',
    '/settings/members/roles/create',
    '/settings/members/roles/role-id',
    '/settings/members/roles/role-id/object/object-id',
    '/settings/members/roles/role-id/add-object-permission',
  ])('keeps generic expansion off for the stateful route %s', (path) => {
    expect(
      isWorkspaceLocationExpandableFromSidePanel(
        createWorkspaceRouteObjects({}),
        path,
      ),
    ).toBe(false);
  });
});
