import { useAtomValue } from 'jotai';
import { useCallback } from 'react';
import { type Hit, scope } from 'scope';

import type { MentionSearchResult } from '@/mention/types/MentionSearchResult';
import { kindOf, kindsState } from '@/records/kinds';
import { word } from '~/areas/word';

/** Whom and what a text can mention. */
const KINDS = [
  'member',
  'person',
  'company',
  'deal',
  'opening',
  'task',
  'note',
];
const COLLEAGUES = 5;

export const useMentionSearch = () => {
  const kinds = useAtomValue(kindsState);

  const searchMentionRecords = useCallback(
    async (query: string): Promise<MentionSearchResult[]> => {
      // Before anything is typed it is most often a colleague that is meant.
      const hits: Hit[] =
        query.trim() === ''
          ? (
              await scope.find('member', {
                fields: ['name'],
                where: { field: 'left_at', empty: true },
                order: ['name'],
                limit: COLLEAGUES,
              })
            ).rows.map(({ id, name }) => ({
              id,
              name: name ?? '',
              kind: 'member',
            }))
          : (
              await scope.act('search', {
                words: query,
                kinds: KINDS,
                limit: 50,
              })
            ).answer.hits;

      return hits.map(({ id, kind: name, name: label }) => {
        const kind = kindOf(kinds, name);

        return {
          recordId: id,
          objectNameSingular: name,
          objectLabelSingular: word(kind?.single ?? name),
          objectLabelPlural: word(kind?.words ?? name),
          label,
          imageUrl: '',
        };
      });
    },
    [kinds],
  );

  return { searchMentionRecords };
};
