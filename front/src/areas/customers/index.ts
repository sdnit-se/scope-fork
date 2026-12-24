import { lazy } from 'react';
import { IconTargetArrow } from 'twenty-ui/icon';

import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { type Area } from '~/areas/area';
import { word } from '~/areas/word';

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
      usePress: () => {
        const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();

        return ({ selectedRecords: [person] }) =>
          openRoutedPageInSidePanel({
            path: `/new-deal/${person.id}`,
            pageTitle: word('New deal'),
          });
      },
    },
  ],
};

export default customers;
