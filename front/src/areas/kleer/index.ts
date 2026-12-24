import { lazy } from 'react';
import { IconFileText } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';
import { PermissionFlagType } from '~/generated-metadata/graphql';

export default {
  addresses: [
    {
      address: '/settings/kleer',
      page: lazy(() => import('./Kleer')),
      may: PermissionFlagType.WORKSPACE,
    },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Kleer',
      Icon: IconFileText,
      address: '/settings/kleer',
    },
  ],
} satisfies Area;
