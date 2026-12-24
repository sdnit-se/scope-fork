import { lazy } from 'react';
import { IconMailCog } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';

export default {
  addresses: [
    {
      address: '/settings/mail-sorting',
      page: lazy(() => import('~/pages/settings/accounts/SettingsMailSorting')),
      named: { label: 'Mail sorting', icon: 'IconMailCog' },
    },
  ],
  settings: [
    {
      group: 'user',
      label: 'Mail sorting',
      Icon: IconMailCog,
      address: '/settings/mail-sorting',
    },
  ],
} satisfies Area;
