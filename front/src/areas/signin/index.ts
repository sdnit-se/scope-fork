import { lazy } from 'react';

import { type Area } from '~/areas/area';

const area: Area = {
  addresses: [
    {
      address: '/settings/profile',
      page: lazy(() =>
        import('./Profile').then(({ Profile }) => ({ default: Profile })),
      ),
    },
  ],
};

export default area;
