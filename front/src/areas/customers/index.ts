import { lazy } from 'react';
import { IconTargetArrow } from 'twenty-ui/icon';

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
      when: ({ numberOfSelectedRecords }) => numberOfSelectedRecords === 1,
      shown: true,
      usePress: () => useBeside('/new-deal'),
    },
  ],
};

export default customers;
