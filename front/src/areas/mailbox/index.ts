import { lazy } from 'react';
import { IconMessageCircle } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';
import { PermissionFlagType } from '~/generated-metadata/graphql';

const page = lazy(() => import('./MailboxPage'));
const thread = lazy(() => import('./ThreadPage'));

export default {
  addresses: [
    {
      address: '/mailbox',
      page,
      named: { label: 'Shared inbox', icon: 'IconMessageCircle' },
    },
    { address: '/mailbox/:threadId', page },
    { address: '/object/thread/:threadId', page: thread, beside: true },
    { address: '/object/message/:messageId', page: thread, beside: true },
    { address: '/object/reply/:replyId', page: thread, beside: true },
    {
      address: '/settings/communications',
      page: lazy(() => import('./MailboxSettings')),
      may: PermissionFlagType.WORKSPACE,
    },
  ],
  settings: [
    {
      group: 'workspace',
      label: 'Communication',
      Icon: IconMessageCircle,
      address: '/settings/communications',
    },
  ],
} satisfies Area;
