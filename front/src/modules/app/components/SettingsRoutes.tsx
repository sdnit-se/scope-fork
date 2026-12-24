import { type ComponentType, lazy, type ReactNode, Suspense } from 'react';
import { Navigate, Outlet, parsePath } from 'react-router-dom';
import { SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';

import {
  type WorkspaceRouteHandle,
  type WorkspaceRouteObject,
} from '@/app/routing/types/WorkspaceRouteObject';
import { SettingsProtectedRouteWrapper } from '@/settings/components/SettingsProtectedRouteWrapper';
import { SettingsSkeletonLoader } from '@/settings/components/SettingsSkeletonLoader';
import { PermissionFlagType } from '~/generated-metadata/graphql';

const page = <Name extends string>(
  name: Name,
  load: () => Promise<Record<Name, ComponentType>>,
) => {
  const Page = lazy<ComponentType>(async () => ({
    default: (await load())[name],
  }));

  return <Page />;
};

const moved = (to: SettingsPath) => (
  <Navigate to={getSettingsPath(to)} replace />
);

const BESIDE: WorkspaceRouteHandle = {
  workspaceSurfaces: ['main', 'side-panel'],
};

/** The pages of Settings that no area has yet, by the right that one needs for them. An area's page at the same address comes before it. */
const PAGES: [
  may: PermissionFlagType | undefined,
  pages: [path: string, page: ReactNode, handle?: WorkspaceRouteHandle][],
][] = [
  [
    undefined,
    [
      [
        SettingsPath.Experience,
        page(
          'SettingsExperience',
          () =>
            import('~/pages/settings/profile/appearance/components/SettingsExperience'),
        ),
      ],
      ['security', moved(SettingsPath.General)],
    ],
  ],
  [
    PermissionFlagType.WORKSPACE,
    [
      [
        SettingsPath.WorkspaceCommunications,
        page(
          'SettingsWorkspaceCommunications',
          () =>
            import('~/pages/settings/communications/SettingsWorkspaceCommunications'),
        ),
      ],
      [
        SettingsPath.NewEmailGroupChannel,
        page(
          'SettingsAccountsNewEmailGroupChannel',
          () =>
            import('~/pages/settings/accounts/SettingsAccountsNewEmailGroupChannel'),
        ),
      ],
      [
        SettingsPath.EmailGroupChannelDetail,
        page(
          'SettingsWorkspaceCommunicationGroupChannelDetail',
          () =>
            import('~/pages/settings/communications/SettingsWorkspaceCommunicationGroupChannelDetail'),
        ),
      ],
    ],
  ],
  [
    PermissionFlagType.LAYOUTS,
    [
      [
        SettingsPath.Layout,
        page(
          'SettingsLayout',
          () => import('~/pages/settings/layout/SettingsLayout'),
        ),
      ],
    ],
  ],
  [
    PermissionFlagType.ROLES,
    [
      [
        SettingsPath.Roles,
        <Navigate
          to={`${getSettingsPath(SettingsPath.WorkspaceMembersPage)}#roles`}
          replace
        />,
        BESIDE,
      ],
    ],
  ],
];

export const settingsRoutes: WorkspaceRouteObject[] = PAGES.flatMap(
  ([may, pages]) =>
    pages.map(([path, element, handle]) => ({
      path,
      handle,
      element:
        may === undefined ? (
          element
        ) : (
          <SettingsProtectedRouteWrapper settingsPermission={may}>
            {element}
          </SettingsProtectedRouteWrapper>
        ),
    })),
);

export const SettingsRouteOutlet = () => (
  <Suspense fallback={<SettingsSkeletonLoader />}>
    <Outlet />
  </Suspense>
);
