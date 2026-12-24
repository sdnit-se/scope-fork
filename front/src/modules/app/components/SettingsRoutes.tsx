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

const members = page(
  'SettingsWorkspaceMembers',
  () => import('~/pages/settings/members/SettingsWorkspaceMembers'),
);

/** The pages of Settings that no area has yet, by the right that one needs for them. An area's page at the same address comes before it. */
const PAGES: [
  may: PermissionFlagType | undefined,
  pages: [path: string, page: ReactNode, handle?: WorkspaceRouteHandle][],
][] = [
  [
    undefined,
    [
      [
        SettingsPath.ProfilePage,
        page(
          'SettingsProfile',
          () => import('~/pages/settings/profile/SettingsProfile'),
        ),
      ],
      [
        SettingsPath.TwoFactorAuthenticationStrategyConfig,
        page(
          'SettingsTwoFactorAuthenticationMethod',
          () =>
            import('~/pages/settings/profile/SettingsTwoFactorAuthenticationMethod'),
        ),
      ],
      [
        SettingsPath.Experience,
        page(
          'SettingsExperience',
          () =>
            import('~/pages/settings/profile/appearance/components/SettingsExperience'),
        ),
      ],
      ['security', moved(SettingsPath.Security)],
    ],
  ],
  [
    PermissionFlagType.CONNECTED_ACCOUNTS,
    [
      [
        SettingsPath.MailSorting,
        page(
          'SettingsMailSorting',
          () => import('~/pages/settings/accounts/SettingsMailSorting'),
        ),
      ],
    ],
  ],
  [
    PermissionFlagType.WORKSPACE,
    [
      [
        SettingsPath.General,
        page(
          'SettingsGeneral',
          () => import('~/pages/settings/general/SettingsGeneral'),
        ),
      ],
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
    PermissionFlagType.WORKSPACE_MEMBERS,
    [
      [
        SettingsPath.WorkspaceMembersPage,
        members,
        {
          ...BESIDE,
          isLocationExpandableFromSidePanel: ({ location }) =>
            ['', '#team', '#roles'].includes(
              (typeof location === 'string' ? parsePath(location) : location)
                .hash ?? '',
            ),
        },
      ],
      [
        SettingsPath.WorkspaceMemberPage,
        page(
          'SettingsWorkspaceMember',
          () => import('~/pages/settings/members/SettingsWorkspaceMember'),
        ),
      ],
    ],
  ],
  [
    PermissionFlagType.SECURITY,
    [
      [
        SettingsPath.NewApprovedAccessDomain,
        page(
          'SettingsSecurityApprovedAccessDomain',
          () =>
            import('~/pages/settings/security/SettingsSecurityApprovedAccessDomain'),
        ),
      ],
    ],
  ],
  [
    PermissionFlagType.DATA_MODEL,
    [
      [
        SettingsPath.Objects,
        page(
          'SettingsObjects',
          () => import('~/pages/settings/data-model/SettingsObjects'),
        ),
        { ...BESIDE, isLocationExpandableFromSidePanel: true },
      ],
      [
        SettingsPath.ObjectDetail,
        page(
          'SettingsObjectDetailPage',
          () => import('~/pages/settings/data-model/SettingsObjectDetailPage'),
        ),
        BESIDE,
      ],
      [
        SettingsPath.NewObject,
        page(
          'SettingsNewObject',
          () => import('~/pages/settings/data-model/SettingsNewObject'),
        ),
        BESIDE,
      ],
      [
        SettingsPath.ObjectNewFieldSelect,
        page(
          'SettingsObjectNewFieldSelect',
          () =>
            import('~/pages/settings/data-model/new-field/SettingsObjectNewFieldSelect'),
        ),
        BESIDE,
      ],
      [
        SettingsPath.ObjectNewFieldConfigure,
        page(
          'SettingsObjectNewFieldConfigure',
          () =>
            import('~/pages/settings/data-model/new-field/SettingsObjectNewFieldConfigure'),
        ),
        BESIDE,
      ],
      [
        SettingsPath.ObjectFieldEdit,
        page(
          'SettingsObjectFieldEdit',
          () => import('~/pages/settings/data-model/SettingsObjectFieldEdit'),
        ),
        BESIDE,
      ],
      [
        SettingsPath.ObjectSearch,
        page(
          'SettingsObjectSearch',
          () => import('~/pages/settings/data-model/SettingsObjectSearch'),
        ),
        BESIDE,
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
      [
        SettingsPath.RoleDetail,
        page(
          'SettingsRoleEdit',
          () => import('~/pages/settings/members/roles/SettingsRoleEdit'),
        ),
        BESIDE,
      ],
      [
        SettingsPath.RoleCreate,
        page(
          'SettingsRoleCreate',
          () => import('~/pages/settings/members/roles/SettingsRoleCreate'),
        ),
        BESIDE,
      ],
      [
        SettingsPath.RoleObjectLevel,
        page(
          'SettingsRoleObjectLevel',
          () =>
            import('~/pages/settings/members/roles/SettingsRoleObjectLevel'),
        ),
        BESIDE,
      ],
      [
        SettingsPath.RoleAddObjectLevel,
        page(
          'SettingsRoleAddObjectLevel',
          () =>
            import('~/pages/settings/members/roles/SettingsRoleAddObjectLevel'),
        ),
        BESIDE,
      ],
    ],
  ],
  [
    PermissionFlagType.API_KEYS_AND_WEBHOOKS,
    [
      [
        SettingsPath.Developers,
        page(
          'SettingsDevelopers',
          () => import('~/pages/settings/developers/SettingsDevelopers'),
        ),
      ],
      [
        SettingsPath.NewApiKey,
        page(
          'SettingsDevelopersApiKeysNew',
          () =>
            import('~/pages/settings/developers/api-keys/SettingsDevelopersApiKeysNew'),
        ),
      ],
      [
        SettingsPath.ApiKeyDetail,
        page(
          'SettingsDevelopersApiKeyDetail',
          () =>
            import('~/pages/settings/developers/api-keys/SettingsDevelopersApiKeyDetail'),
        ),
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
