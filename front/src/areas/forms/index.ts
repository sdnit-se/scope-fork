import { lazy } from 'react';
import { AppPath } from 'twenty-shared/types';
import { IconForms } from 'twenty-ui/icon';

import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { type Area } from '~/areas/area';
import { word } from '~/areas/word';

const page = lazy(() =>
  import('@/website-forms/WebsiteFormsPage').then((module) => ({
    default: module.WebsiteFormsPage,
  })),
);

export default {
  addresses: [
    {
      address: AppPath.Forms,
      page,
      named: { label: 'Forms', icon: 'IconForms' },
    },
    { address: AppPath.FormSubmission, page },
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
