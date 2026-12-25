import { lazy } from 'react';
import { AppPath } from 'twenty-shared/types';
import { IconForms } from 'twenty-ui/icon';

import { type Area } from '~/areas/area';
import { useBeside } from '~/areas/beside';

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
      sees: 'form',
      named: { label: 'Forms', icon: 'IconForms' },
    },
    { address: AppPath.FormSubmission, page, sees: 'form' },
    {
      address: '/forms/of/:id',
      page: lazy(() => import('./FormsOfPerson')),
      beside: 'Forms from the website',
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
      usePress: () => useBeside('/forms/of'),
    },
  ],
} satisfies Area;
