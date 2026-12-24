import { lazy } from 'react';
import { IconForms } from 'twenty-ui/icon';

import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { type Area } from '~/areas/area';
import { word } from '~/areas/word';

export default {
  addresses: [
    {
      address: '/forms/of/:id',
      page: lazy(() => import('./FormsOfPerson')),
      beside: true,
    },
  ],
  buttons: [
    {
      name: 'forms.of',
      label: 'Forms from the website',
      text: 'Forms from the website',
      Icon: IconForms,
      kind: 'person',
      place: 'records',
      shown: true,
      when: ({ numberOfSelectedRecords }) => numberOfSelectedRecords === 1,
      usePress: () => {
        const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();

        return ({ selectedRecords }) =>
          openRoutedPageInSidePanel({
            path: `/forms/of/${selectedRecords[0].id}`,
            pageTitle: word('Forms from the website'),
            resetNavigationStack: true,
          });
      },
    },
  ],
} satisfies Area;
