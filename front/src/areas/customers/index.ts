import { lazy } from 'react';
import { IconTargetArrow } from 'twenty-ui/icon';

import { kindOf, kindsState, mayBegin } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type Area } from '~/areas/area';
import { useBeside } from '~/areas/beside';

const customers: Area = {
  addresses: [
    {
      address: '/new-deal/:person',
      page: lazy(() => import('./NewDeal')),
      beside: 'New deal',
    },
  ],
  buttons: [
    {
      name: 'deal.start',
      label: 'New deal',
      text: 'New deal',
      Icon: IconTargetArrow,
      place: 'records',
      kind: 'person',
      when: ({ numberOfSelectedRecords }) =>
        numberOfSelectedRecords === 1 &&
        mayBegin(kindOf(jotaiStore.get(kindsState), 'deal')),
      shown: true,
      at: 8,
      usePress: () => useBeside('/new-deal'),
    },
  ],
};

export default customers;
