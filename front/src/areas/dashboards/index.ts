import { lazy } from 'react';

import { type Area } from '~/areas/area';

const block = lazy(() => import('./OnPage'));

export default {
  addresses: [
    {
      address: '/object/dashboard/:id',
      page: lazy(() => import('./Dashboard')),
    },
  ],
  blocks: { chart: block, text: block, web: block },
} satisfies Area;
