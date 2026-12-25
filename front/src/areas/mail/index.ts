import { lazy } from 'react';
import { IconMail, IconNotes } from 'twenty-ui/icon';

import { type Area, type Button } from '~/areas/area';
import { useBeside } from '~/areas/beside';
import { mayWrite } from '~/areas/mail/mayWrite';

const buttons = ['person', 'company', 'deal'].flatMap((kind): Button[] =>
  [
    { name: 'mail.write', label: 'Send mail', Icon: IconMail, address: '/mail/write', at: 4 },
    { name: 'mail.log', label: 'Log mail', Icon: IconNotes, address: '/mail/log', at: 5 },
  ].map(({ name, label, Icon, address, at }) => ({
    name: `${name}.${kind}`,
    label,
    text: label,
    Icon,
    kind,
    place: 'records',
    shown: true,
    at,
    when: ({ numberOfSelectedRecords }) =>
      numberOfSelectedRecords === 1 && mayWrite(),
    usePress: () => useBeside(address),
  })),
);

export default {
  addresses: [
    {
      address: '/mail/write/:id',
      page: lazy(() => import('./WriteMail')),
      beside: 'Send mail',
    },
    {
      address: '/mail/log/:id',
      page: lazy(() => import('./LogMail')),
      beside: 'Log mail',
    },
  ],
  buttons,
} satisfies Area;
