import { lazy } from 'react';
import { AppPath } from 'twenty-shared/types';

import { type Area } from '~/areas/area';

const page = lazy(() => import('./InboxPage'));

export default {
  addresses: [
    {
      address: AppPath.Inbox,
      page,
      named: { label: 'Inbox', icon: 'IconInbox' },
    },
    { address: AppPath.InboxItem, page },
  ],
} satisfies Area;
