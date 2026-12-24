import { lazy } from 'react';
import { IconApps } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';

const page = lazy(() => import('./GmailSettings'));

export default {
  addresses: [
    { address: '/settings/app-preferences', page },
    // Where the menu led before, and where people have it saved.
    { address: '/settings/app-preferences/:any', page },
    { address: '/settings/accounts', page },
  ],
  settings: [
    {
      group: 'user',
      label: 'Apps preferences',
      Icon: IconApps,
      address: '/settings/app-preferences',
    },
  ],
} satisfies Area;
