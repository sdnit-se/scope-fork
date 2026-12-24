import { lazy } from 'react';

import { type Area } from '~/areas/area';
import { PermissionFlagType } from '~/generated-metadata/graphql';

const Access = lazy(() =>
  import('./Access').then(({ Access }) => ({ default: Access })),
);

const area: Area = {
  addresses: [
    { address: '/access', page: Access, may: PermissionFlagType.ROLES },
    // Letters from before lead here, with the company's name in the address.
    { address: '/:company/access', page: Access, may: PermissionFlagType.ROLES },
    {
      address: '/settings/members',
      page: lazy(() =>
        import('./Members').then(({ Members }) => ({ default: Members })),
      ),
      may: PermissionFlagType.WORKSPACE_MEMBERS,
      beside: 'Members',
    },
    {
      address: '/settings/members/roles/:role',
      page: lazy(() => import('./Role').then(({ Role }) => ({ default: Role }))),
      may: PermissionFlagType.ROLES,
      beside: 'Role',
    },
    {
      address: '/settings/members/:member',
      page: lazy(() =>
        import('./Member').then(({ Member }) => ({ default: Member })),
      ),
      may: PermissionFlagType.WORKSPACE_MEMBERS,
    },
    {
      address: '/settings/general',
      page: lazy(() =>
        import('./Company').then(({ Company }) => ({ default: Company })),
      ),
      may: PermissionFlagType.WORKSPACE,
    },
  ],
};

export default area;
