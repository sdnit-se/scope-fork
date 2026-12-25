import { lazy } from 'react';
import { AppPath } from 'twenty-shared/types';
import { IconForms } from 'twenty-ui/icon';

import { kindOf, kindsState } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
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
      sees: 'form',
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
      at: 6,
      // Whoever may not see the forms may not read what was sent with them either.
      when: ({ numberOfSelectedRecords }) =>
        numberOfSelectedRecords === 1 &&
        kindOf(jotaiStore.get(kindsState), 'form') !== undefined,
      usePress: () => useBeside('/forms/of'),
    },
  ],
} satisfies Area;
