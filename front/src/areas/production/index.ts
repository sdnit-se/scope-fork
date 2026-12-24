import { lazy } from 'react';
import { IconAdjustments, IconServer } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';
import { PermissionFlagType } from '~/generated-metadata/graphql';

export default {
  addresses: [
    {
      address: '/settings/operations',
      page: lazy(() => import('./Operations')),
      may: PermissionFlagType.SECURITY,
    },
    {
      address: '/settings/set-up',
      page: lazy(() => import('./SetUp')),
      may: PermissionFlagType.SECURITY,
    },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Set up',
      Icon: IconAdjustments,
      address: '/settings/set-up',
    },
    {
      group: 'workspace',
      label: 'Running Scope',
      Icon: IconServer,
      address: '/settings/operations',
    },
  ],
} satisfies Area;
