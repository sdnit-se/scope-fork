import { lazy } from 'react';
import {
  IconCopy,
  IconFilter,
  IconMailCheck,
  IconMailOff,
  IconUserPlus,
  IconUsers,
} from 'twenty-ui/icon';

import { type CommandMenuContextApi } from '@/command-menu-item/types/CommandMenuContextApi';
import { type Area } from '~/areas/area';
import { useBesideMany, useCopy, useStop } from '~/areas/audience/presses';
import { useBeside } from '~/areas/beside';

const isOne = ({
  numberOfSelectedRecords,
  isSelectAll,
}: CommandMenuContextApi) => numberOfSelectedRecords === 1 && !isSelectAll;

export default {
  addresses: [
    {
      address: '/audience/consent/:id',
      page: lazy(() => import('./Consent')),
      beside: 'Consent to mail',
    },
    {
      address: '/audience/stop/:id?',
      page: lazy(() => import('./Stop')),
      beside: 'Automatic mailings',
    },
    {
      address: '/audience/members/:id',
      page: lazy(() => import('./Members')),
      beside: 'Who is on the list',
    },
    {
      address: '/audience/source/:id',
      page: lazy(() => import('./Source')),
      beside: 'Where the list gets its people',
    },
    {
      address: '/audience/add',
      page: lazy(() => import('./AddToList')),
      beside: 'Add to a mailing list',
    },
  ],
  buttons: [
    {
      name: 'audience.stop',
      label: 'Stop automatic mailings',
      text: 'Stop mailings',
      Icon: IconMailOff,
      kind: 'person',
      place: 'records',
      shown: true,
      at: 7,
      when: ({ kind, isSelectAll }) =>
        !isSelectAll && kind?.may.includes('change') === true,
      usePress: useStop,
    },
    {
      name: 'audience.consent',
      label: 'Consent to mail',
      Icon: IconMailCheck,
      kind: 'person',
      place: 'records',
      when: isOne,
      usePress: () => useBeside('/audience/consent'),
    },
    {
      name: 'audience.add',
      label: 'Add to a mailing list',
      Icon: IconUserPlus,
      kind: 'person',
      place: 'records',
      usePress: () => useBesideMany('/audience/add'),
    },
    {
      name: 'audience.add-all',
      label: 'Add everybody here to a mailing list',
      Icon: IconUserPlus,
      kind: 'person',
      place: 'kind',
      group: 'view',
      usePress: () => useBesideMany('/audience/add', true),
    },
    {
      name: 'audience.members',
      label: 'Who is on the list',
      text: 'Members',
      Icon: IconUsers,
      kind: 'list',
      place: 'records',
      shown: true,
      when: isOne,
      usePress: () => useBeside('/audience/members'),
    },
    {
      name: 'audience.source',
      label: 'Where the list gets its people',
      text: 'Source',
      Icon: IconFilter,
      kind: 'list',
      place: 'records',
      shown: true,
      when: isOne,
      usePress: () => useBeside('/audience/source'),
    },
    {
      name: 'audience.copy',
      label: 'Duplicate list',
      text: 'Duplicate',
      Icon: IconCopy,
      kind: 'list',
      place: 'records',
      shown: true,
      when: isOne,
      usePress: useCopy,
    },
  ],
} satisfies Area;
