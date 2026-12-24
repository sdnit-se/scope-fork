import { lazy } from 'react';

import { type Area } from '~/areas/area';
import { PermissionFlagType } from '~/generated-metadata/graphql';

const area: Area = {
  addresses: [
    {
      address: '/settings/developers',
      page: lazy(() =>
        import('./Programs').then(({ Programs }) => ({ default: Programs })),
      ),
      may: PermissionFlagType.API_KEYS_AND_WEBHOOKS,
    },
  ],
};

export default area;
