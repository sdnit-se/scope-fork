import { lazy } from 'react';

import { type Area } from '~/areas/area';

export default {
  blocks: {
    files: lazy(() => import('./Files')),
    preview: lazy(() => import('./Preview')),
  },
  tabs: { file: [{ type: 'preview', title: 'Preview', icon: 'IconEye' }] },
} satisfies Area;
