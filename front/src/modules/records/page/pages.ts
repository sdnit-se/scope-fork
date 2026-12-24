import { atom, useAtomValue } from 'jotai';
import { useMemo } from 'react';
import { type Kind, type Row } from 'scope';

import { kindsState } from '@/records/kinds';
import { type Layout, layoutOf, usual, usualForm } from '@/records/page/layout';

/** The page that shows a record of a kind, or the form that makes one. */
export type Sort = 'record' | 'form';

export type Page = Row<'page', 'name' | 'sort' | 'kind' | 'layout'>;

/** The pages that the company has arranged. `Start` fills it and keeps it true. */
export const pagesState = atom<Page[]>([]);

/** Pages as they are being arranged and not saved yet, by `pageKey`. */
export const draftsState = atom<Record<string, Layout>>({});

export const pageKey = (sort: Sort, kind: string) => `${sort}.${kind}`;

export const pageOf = (pages: Page[], sort: Sort, kind: string) =>
  pages.find((page) => page.sort === sort && page.kind === kind);

/** How a page of a kind is when nobody has arranged it. */
export const unarranged = (sort: Sort, kind: Kind, kinds: Kind[]) =>
  sort === 'form' ? usualForm : usual(kind, kinds);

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
