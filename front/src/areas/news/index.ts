import { lazy } from 'react';

import { type Area } from '~/areas/area';

export default {
  addresses: [
    { address: '/shebang/news', page: lazy(() => import('./NewsPage')) },
  ],
} satisfies Area;
