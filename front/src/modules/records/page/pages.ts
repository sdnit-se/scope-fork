import { atom, useAtomValue } from 'jotai';
import { useMemo } from 'react';
import { type Change, type Kind, type Row } from 'scope';
import { fastDeepEqual } from 'twenty-shared/utils';
import { v4 } from 'uuid';

import { kindOf, kindsState } from '@/records/kinds';
import { type Layout, layoutOf, usual, usualForm } from '@/records/page/layout';

/** The page that shows a record of a kind, or the form that makes one. */
export type Sort = 'record' | 'form';

export type Page = Row<'page', 'name' | 'sort' | 'kind' | 'layout'>;

/** The pages that the company has arranged. `Start` fills it and keeps it true. */
export const pagesState = atom<Page[]>([]);

/** Pages as they are being arranged and not saved yet, by `pageKey`. */
export const draftsState = atom<Record<string, Layout>>({});

export const pageKey = (sort: Sort, kind: string) => `${sort}.${kind}`;

/** What the tabs of a record's page are known by, on a page of its own or in the panel beside another one. */
export const tabsOf = (kind: string, id: string, isBeside = false) =>
  `record-page-${kind}-${id}${isBeside ? '-beside' : ''}`;

export const pageOf = (pages: Page[], sort: Sort, kind: string) =>
  pages.find((page) => page.sort === sort && page.kind === kind);

/** How a page of a kind is when nobody has arranged it. */
export const unarranged = (sort: Sort, kind: Kind, kinds: Kind[]) =>
  sort === 'form' ? usualForm : usual(kind, kinds);

/** What has to be saved for the pages to be as they have been arranged. One that is as nobody arranged it needs no record. */
export const pageChanges = (
  drafts: Record<string, Layout>,
  pages: Page[],
  kinds: Kind[],
): Change[] =>
  Object.entries(drafts).flatMap(([key, layout]): Change[] => {
    const [sort, name] = key.split('.') as [Sort, string];
    const kind = kindOf(kinds, name);
    if (kind === undefined) return [];
    const page = pageOf(pages, sort, name);
    const isUsual = fastDeepEqual(layout, unarranged(sort, kind, kinds));
    if (page === undefined) {
      return isUsual
        ? []
        : [
            {
              kind: 'page',
              id: v4(),
              make: true,
              set: { sort, kind: name, layout },
            },
          ];
    }
    if (isUsual) return [{ kind: 'page', id: page.id, trash: true }];

    return fastDeepEqual(layout, layoutOf(page.layout))
      ? []
      : [
          {
            kind: 'page',
            id: page.id,
            set: { layout },
            from: { layout: page.layout },
          },
        ];
  });

/** How the page of a kind is laid out, as it is being arranged right now or else as the company has it. */
export const useLayout = (kind: Kind, sort: Sort = 'record'): Layout => {
  const kinds = useAtomValue(kindsState);
  const page = pageOf(useAtomValue(pagesState), sort, kind.name);
  const draft = useAtomValue(draftsState)[pageKey(sort, kind.name)];

  return useMemo(
    () => draft ?? layoutOf(page?.layout) ?? unarranged(sort, kind, kinds),
    [draft, page?.layout, sort, kind, kinds],
  );
};
