import { lazy } from 'react';
import { type CommandMenuContextApi } from 'twenty-shared/types';
import {
  IconCopy,
  IconFilter,
  IconMailCheck,
  IconMailOff,
  IconUserPlus,
  IconUsers,
} from 'twenty-ui/icon';

import { type Area } from '~/areas/area';
import { useBeside, useBesideMany, useCopy } from '~/areas/audience/presses';

const isOne = ({ numberOfSelectedRecords, isSelectAll }: CommandMenuContextApi) =>
  numberOfSelectedRecords === 1 && !isSelectAll;

export default {
  addresses: [
    {
      address: '/audience/consent/:id',
      page: lazy(() => import('./Consent')),
      beside: true,
    },
    {
      address: '/audience/stop',
      page: lazy(() => import('./Stop')),
      beside: true,
    },
    {
      address: '/audience/members/:id',
      page: lazy(() => import('./Members')),
      beside: true,
    },
    {
      address: '/audience/source/:id',
      page: lazy(() => import('./Source')),
      beside: true,
    },
    {
      address: '/audience/add',
      page: lazy(() => import('./AddToList')),
      beside: true,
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
      when: ({ objectPermissions, isSelectAll }) =>
        !isSelectAll && objectPermissions.canUpdateObjectRecords,
      usePress: () => useBesideMany('/audience/stop', 'Automatic mailings'),
    },
    {
      name: 'audience.consent',
      label: 'Newsletter consent',
      Icon: IconMailCheck,
      kind: 'person',
      place: 'records',
      when: isOne,
      usePress: () => useBeside('/audience/consent', 'Newsletter consent'),
    },
    {
      name: 'audience.add',
      label: 'Add to a mailing list',
      Icon: IconUserPlus,
      kind: 'person',
      place: 'records',
      usePress: () => useBesideMany('/audience/add', 'Add to a mailing list'),
    },
    {
      name: 'audience.add-all',
      label: 'Add everybody here to a mailing list',
      Icon: IconUserPlus,
      kind: 'person',
      place: 'kind',
      when: ({ pageType, numberOfSelectedRecords }) =>
        String(pageType) === 'INDEX_PAGE' && numberOfSelectedRecords === 0,
      usePress: () =>
        useBesideMany('/audience/add', 'Add to a mailing list', true),
    },
    {
      name: 'audience.members',
      label: 'Who is on the list',
      text: 'People',
      Icon: IconUsers,
      kind: 'list',
      place: 'records',
      shown: true,
      when: isOne,
      usePress: () => useBeside('/audience/members', 'Who is on the list'),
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
      usePress: () =>
        useBeside('/audience/source', 'Where the list gets its people'),
    },
    {
      name: 'audience.copy',
      label: 'Duplicate list',
      Icon: IconCopy,
      kind: 'list',
      place: 'records',
      when: isOne,
      usePress: useCopy,
    },
  ],
} satisfies Area;
