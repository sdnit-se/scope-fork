import { lazy } from 'react';

import { type Area } from '~/areas/area';

export default {
  addresses: [
    {
      address: '/shebang/news',
      page: lazy(() => import('./NewsPage')),
      named: { label: 'News', icon: 'IconNews' },
    },
  ],
} satisfies Area;
