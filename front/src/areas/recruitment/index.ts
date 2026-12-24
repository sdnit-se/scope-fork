import { lazy } from 'react';
import { IconArchive, IconForms, IconLock } from 'twenty-ui/icon';

import { kindOf, kindsState } from '@/records/kinds';
import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type Area, type Button } from '~/areas/area';
import { word } from '~/areas/word';

/** Opens a panel beside the one record that is selected or open. */
const usePanel = (address: string, title: string) => {
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();

  return ({ selectedRecords }: { selectedRecords: { id: string }[] }) =>
    openRoutedPageInSidePanel({
      path: `${address}/${selectedRecords[0].id}`,
      pageTitle: word(title),
      resetNavigationStack: true,
    });
};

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
  usePress: () => usePanel('/recruitment/notes', 'Confidential notes'),
});

export default {
  addresses: [
    { address: '/recruitment/moves', page: lazy(() => import('./Moves')) },
    {
      address: '/recruitment/notes/:id',
      page: lazy(() => import('./Notes')),
      beside: true,
    },
    {
      address: '/recruitment/case/:id',
      page: lazy(() => import('./Case')),
      beside: true,
    },
    {
      address: '/recruitment/answers/:id',
      page: lazy(() => import('./Answers')),
      beside: true,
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
      usePress: () => usePanel('/recruitment/answers', 'Website application'),
    },
    {
      name: 'recruitment.case',
      label: 'How long the case is kept',
      Icon: IconArchive,
      kind: 'application',
      place: 'records',
      when: ({ numberOfSelectedRecords }) => numberOfSelectedRecords === 1,
      usePress: () => usePanel('/recruitment/case', 'How long the case is kept'),
    },
  ],
} satisfies Area;
