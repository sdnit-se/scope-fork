import { useCallback } from 'react';
import { scope } from 'scope';

import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { mayWrite } from '~/areas/mail/mayWrite';
import { word } from '~/areas/word';

/** As a link does, and not in a new tab: Safari keeps that open and empty. */
const openMailProgram = (address: string) =>
  Object.assign(document.createElement('a'), {
    href: `mailto:${address}`,
  }).click();

/**
 * Writes to an address: here beside the list, from the reader's own Gmail, when that may send and we know whose address it is. Otherwise the
 * computer's own mail program does it.
 */
export const useWriteTo = () => {
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();

  return useCallback(
    async (address: string) => {
      const { answers } = await scope
        .call([
          {
            do: 'find',
            with: {
              kind: 'person',
              fields: [],
              where: {
                any: ['email', 'more_emails'].map((field) => ({
                  field,
                  is: [address],
                })),
              },
              limit: 1,
            },
          },
          {
            do: 'find',
            with: {
              kind: 'connection',
              fields: [],
              where: {
                all: [
                  { field: 'purpose', is: 'send' },
                  { field: 'ended_at', empty: true },
                  { field: 'over_at', empty: true },
                ],
              },
              limit: 1,
            },
          },
        ])
        // Whoever may see neither still has a mail program.
        .catch(() => ({ answers: [] }));
      const [person, way] = answers.map(({ rows }) => rows[0]);
      if (person && way && mayWrite())
        openRoutedPageInSidePanel({
          path: `/mail/write/${person.id}?to=${encodeURIComponent(address)}`,
          pageTitle: word('Send mail'),
          resetNavigationStack: true,
        });
      else openMailProgram(address);
    },
    [openRoutedPageInSidePanel],
  );
};
