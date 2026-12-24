import { render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { type ReactNode } from 'react';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import { AppPath, SettingsPath } from 'twenty-shared/types';

import { WorkspaceRouteObjectsContext } from '@/app/routing/components/WorkspaceRouteObjectsProvider';
import { type WorkspaceRouteObject } from '@/app/routing/types/WorkspaceRouteObject';
import { getWorkspaceRouteObjectsForSurface } from '@/app/routing/utils/getWorkspaceRouteObjectsForSurface';
import { RouteContextStoreProvider } from '@/context-store/components/RouteContextStoreProvider';
import { type RouteContextStoreProviderEffect } from '@/context-store/components/RouteContextStoreProviderEffect';
import { type View } from '@/start/arrangement';
import { fill } from '@/start/start';
import {
  jotaiStore,
  resetJotaiStore,
} from '@/ui/utilities/state/jotai/jotaiStore';
import { KNOWN } from '~/testing/known';

jest.mock('@/context-store/components/RouteContextStoreProviderEffect', () => ({
  RouteContextStoreProviderEffect: ({
    view,
    kind,
    isRecordIndexPage,
    isRecordShowPage,
  }: Parameters<typeof RouteContextStoreProviderEffect>[0]) => (
    <div
      data-testid="route-context-store"
      data-view-id={view?.id}
      data-kind={kind}
      data-is-record-index-page={isRecordIndexPage}
      data-is-record-show-page={isRecordShowPage}
    />
  ),
}));

const MAIN_AND_SIDE_PANEL = ['main', 'side-panel'] as const;

const routeObjects: WorkspaceRouteObject[] = [
  {
    path: AppPath.RecordIndexPage,
    element: null,
    handle: { workspaceSurfaces: MAIN_AND_SIDE_PANEL },
  },
  {
    path: AppPath.RecordShowPage,
    element: null,
    handle: { workspaceSurfaces: MAIN_AND_SIDE_PANEL },
  },
  { path: '/recruitment/moves', element: null },
  {
    path: `/${AppPath.Settings}`,
    element: <Outlet />,
    children: [
      { path: SettingsPath.NewObject, element: null },
      { path: SettingsPath.ObjectNewFieldSelect, element: null },
    ],
  },
];

const mainSurfaceRouteObjects = getWorkspaceRouteObjectsForSurface(
  routeObjects,
  'main',
);

const sidePanelRouteObjects = getWorkspaceRouteObjectsForSurface(
  routeObjects,
  'side-panel',
);

const MainSurfaceLayout = () => (
  <>
    <RouteContextStoreProvider />
    <Outlet />
  </>
);

const MainSurfaceRoutes = () =>
  useRoutes([
    { element: <MainSurfaceLayout />, children: mainSurfaceRouteObjects },
  ]);

const SidePanelHostLayout = () => (
  <>
    <Outlet />
    {useRoutes(sidePanelRouteObjects, '/object/person/record-1')}
  </>
);

const SidePanelHostRoutes = () =>
  useRoutes([
    { element: <SidePanelHostLayout />, children: mainSurfaceRouteObjects },
  ]);

const renderAt = (initialEntry: string, children: ReactNode) =>
  render(
    <Provider store={jotaiStore}>
      <WorkspaceRouteObjectsContext.Provider value={routeObjects}>
        <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
      </WorkspaceRouteObjectsContext.Provider>
    </Provider>,
  );

const view = (id: string, kind: string): View => ({
  id,
  name: id,
  icon: null,
  looks: 'table',
  ask: { kind },
  columns: [],
  groups: null,
  place: 0,
  owner: null,
});

beforeEach(async () => {
  resetJotaiStore();
  await fill({
    ...KNOWN,
    views: [view('company-view', 'company'), view('person-view', 'person')],
  });
});

describe('RouteContextStoreProvider', () => {
  it('accepts a query-param view owned by the route object', () => {
    renderAt('/objects/companies?viewId=company-view', <MainSurfaceRoutes />);

    expect(screen.getByTestId('route-context-store')).toHaveAttribute(
      'data-view-id',
      'company-view',
    );
  });

  it('falls back when the query-param view belongs to another object', () => {
    renderAt('/objects/companies?viewId=person-view', <MainSurfaceRoutes />);

    expect(screen.getByTestId('route-context-store')).toHaveAttribute(
      'data-view-id',
      'company-view',
    );
  });

  it('resolves the object on settings object pages', () => {
    renderAt(
      '/settings/objects/companies/new-field/select',
      <MainSurfaceRoutes />,
    );

    expect(screen.getByTestId('route-context-store')).toHaveAttribute(
      'data-kind',
      'company',
    );
  });

  it('does not read a static settings segment as an object name', () => {
    renderAt('/settings/objects/new', <MainSurfaceRoutes />);

    expect(screen.getByTestId('route-context-store')).not.toHaveAttribute(
      'data-kind',
    );
  });

  it('clears the object and the view on a page of an area', () => {
    renderAt('/recruitment/moves', <MainSurfaceRoutes />);

    const routeContextStore = screen.getByTestId('route-context-store');

    expect(routeContextStore).not.toHaveAttribute('data-view-id');
    expect(routeContextStore).not.toHaveAttribute('data-kind');
  });

  it('resolves the side panel object from the panel location rather than the main surface route params', () => {
    renderAt('/objects/companies', <SidePanelHostRoutes />);

    expect(screen.getByTestId('route-context-store')).toHaveAttribute(
      'data-kind',
      'person',
    );
  });
});
