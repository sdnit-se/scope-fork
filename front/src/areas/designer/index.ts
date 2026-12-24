import { lazy } from 'react';

import { type Area } from '~/areas/area';

const page = lazy(() => import('./DesignerPage'));

export default {
  addresses: [
    { address: '/shebang/mail/*', page },
    // What they were called before, which is in people's bookmarks still.
    { address: '/shebang/epost/*', page },
  ],
} satisfies Area;
