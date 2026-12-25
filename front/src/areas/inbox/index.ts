import { AppPath } from 'twenty-shared/types';

import { type Area } from '~/areas/area';
import { soon } from '~/utils/soon';

const page = soon(() => import('./InboxPage'));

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
