import { lazy } from 'react';
import { IconArchive, IconForms, IconLock } from 'twenty-ui/icon';

import { kindOf, kindsState } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type Area, type Button } from '~/areas/area';
import { useBeside } from '~/areas/beside';

/** Only those who were given it by name know of the confidential notes, and what is beside them is for the same people. */
export const mayReadConfidential = () =>
  kindOf(jotaiStore.get(kindsState), 'sealed') !== undefined;

const notes = (kind: string): Button => ({
  name: `recruitment.notes.${kind}`,
  label: 'Confidential notes',
  text: 'Confidential notes',
  Icon: IconLock,
  kind,
  place: 'records',
  shown: true,
  when: ({ numberOfSelectedRecords }) =>
    numberOfSelectedRecords === 1 && mayReadConfidential(),
  usePress: () => useBeside('/recruitment/notes'),
});

export default {
  addresses: [
    { address: '/recruitment/moves', page: lazy(() => import('./Moves')) },
    {
      address: '/recruitment/notes/:id',
      page: lazy(() => import('./Notes')),
      // Who may know of the notes changes while a page is open, and then what it has read goes from it too.
      sees: 'sealed',
      beside: 'Confidential notes',
    },
    {
      address: '/recruitment/case/:id',
      page: lazy(() => import('./Case')),
      beside: 'How long the case is kept',
    },
    {
      address: '/recruitment/answers/:id',
      page: lazy(() => import('./Answers')),
      sees: 'sealed',
      beside: 'Website application',
    },
  ],
  buttons: [
    notes('application'),
    notes('person'),
    {
      name: 'recruitment.answers',
      label: 'Website application',
      text: 'Website application',
      Icon: IconForms,
      kind: 'application',
      place: 'records',
      shown: true,
      when: ({ numberOfSelectedRecords }) =>
        numberOfSelectedRecords === 1 && mayReadConfidential(),
      usePress: () => useBeside('/recruitment/answers'),
    },
    {
      name: 'recruitment.case',
      label: 'How long the case is kept',
      text: 'How long it is kept',
      Icon: IconArchive,
      kind: 'application',
      place: 'records',
      // A case from the old program is not over until somebody has confirmed it there, which the list that asks for its day cannot say.
      shown: true,
      when: ({ numberOfSelectedRecords }) => numberOfSelectedRecords === 1,
      usePress: () => useBeside('/recruitment/case'),
    },
  ],
} satisfies Area;
