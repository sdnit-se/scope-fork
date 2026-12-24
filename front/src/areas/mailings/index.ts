import { lazy } from 'react';
import { IconMailCog } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';

const Sent = lazy(() => import('./Sent'));

export default {
  addresses: [
    { address: '/settings/mailings', page: lazy(() => import('./Switch')) },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Mail to many',
      Icon: IconMailCog,
      address: '/settings/mailings',
    },
  ],
  // The second is what a page that came along from the old program calls it.
  blocks: { mailing: Sent, message_campaign_body: Sent },
  tabs: { mailing: [{ type: 'mailing', title: 'Mail', icon: 'IconMail' }] },
} satisfies Area;
