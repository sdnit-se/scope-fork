import { lazy, Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';

import { LazyRoute } from '@/app/components/LazyRoute';
import { type WorkspaceRouteObject } from '@/app/routing/types/WorkspaceRouteObject';
import { SettingsSkeletonLoader } from '@/settings/components/SettingsSkeletonLoader';
import { areaRoutes } from '~/areas/routes';
import { soon } from '~/utils/soon';
import { RecordIndexSkeletonLoader } from '@/object-record/record-index/components/RecordIndexSkeletonLoader';

const RecordIndexPage = soon(() =>
  import('~/pages/object-record/RecordIndexPage').then((module) => ({
    default: module.RecordIndexPage,
  })),
);

const RecordShowPage = soon(() =>
  import('~/pages/object-record/RecordShowPage').then((module) => ({
    default: module.RecordShowPage,
  })),
);

const MobileHomePage = lazy(() =>
  import('~/pages/mobile-home/MobileHomePage').then((module) => ({
    default: module.MobileHomePage,
  })),
);

const NotFound = lazy(() =>
  import('~/pages/not-found/NotFound').then((module) => ({
    default: module.NotFound,
  })),
);

const MAIN_AND_SIDE_PANEL = ['main', 'side-panel'] as const;
const SETTINGS_ROOT_PATH = AppPath.SettingsCatchAll.replace('/*', '');

export const createWorkspaceRouteObjects = (): WorkspaceRouteObject[] => [
  ...areaRoutes(false),
  {
    path: AppPath.Index,
    element: <RecordIndexSkeletonLoader />,
  },
  {
    path: AppPath.RecordIndexPage,
    element: (
      <LazyRoute fallback={<RecordIndexSkeletonLoader />}>
        <RecordIndexPage />
      </LazyRoute>
    ),
    handle: {
      workspaceSurfaces: MAIN_AND_SIDE_PANEL,
      isLocationExpandableFromSidePanel: true,
    },
  },
  {
    path: AppPath.RecordShowPage,
    element: (
      <LazyRoute>
        <RecordShowPage />
      </LazyRoute>
    ),
    handle: { workspaceSurfaces: MAIN_AND_SIDE_PANEL },
  },
  {
    path: AppPath.Home,
    element: (
      <LazyRoute>
        <MobileHomePage />
      </LazyRoute>
    ),
  },
  {
    path: SETTINGS_ROOT_PATH,
    element: (
      <Suspense fallback={<SettingsSkeletonLoader />}>
        <Outlet />
      </Suspense>
    ),
    children: areaRoutes(true),
  },
  {
    path: AppPath.NotFoundWildcard,
    element: (
      <LazyRoute>
        <NotFound />
      </LazyRoute>
    ),
  },
];
