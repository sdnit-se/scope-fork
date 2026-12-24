import { lazy } from 'react';
import { IconMail, IconNotes } from 'twenty-ui/icon';

import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { type Area, type Button } from '~/areas/area';
import { word } from '~/areas/word';

/** Opens a panel beside the one record that is selected or open. */
const usePanel = (address: string, title: string) => () => {
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();

  return ({ selectedRecords }: { selectedRecords: { id: string }[] }) =>
    openRoutedPageInSidePanel({
      path: `${address}/${selectedRecords[0].id}`,
      pageTitle: word(title),
      resetNavigationStack: true,
    });
};

const buttons = ['person', 'company', 'deal'].flatMap((kind): Button[] =>
  [
    { name: 'mail.write', label: 'Send mail', Icon: IconMail },
    { name: 'mail.log', label: 'Log mail', Icon: IconNotes },
  ].map(({ name, label, Icon }) => ({
    name: `${name}.${kind}`,
    label,
    text: label,
    Icon,
    kind,
    place: 'records',
    shown: true,
    when: ({ numberOfSelectedRecords }) => numberOfSelectedRecords === 1,
    usePress: usePanel(name === 'mail.write' ? '/mail/write' : '/mail/log', label),
  })),
);

export default {
  addresses: [
    {
      address: '/mail/write/:id',
      page: lazy(() => import('./WriteMail')),
      beside: true,
    },
    {
      address: '/mail/log/:id',
      page: lazy(() => import('./LogMail')),
      beside: true,
    },
  ],
  buttons,
} satisfies Area;
