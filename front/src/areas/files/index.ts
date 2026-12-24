import { lazy } from 'react';

import { type Area } from '~/areas/area';

export default {
  blocks: { files: lazy(() => import('./Files')) },
} satisfies Area;
