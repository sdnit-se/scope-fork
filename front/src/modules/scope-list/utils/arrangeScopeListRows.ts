import { isDefined } from 'twenty-shared/utils';

import {
  type ScopeListMatch,
  type ScopeListRow,
} from '@/scope-list/types/ScopeListRow';

const SWEDISH_COLLATOR = new Intl.Collator('sv');

export const arrangeScopeListRows = ({
  rows,
  search,
  matches,
  sort,
}: {
  rows: ScopeListRow[];
  search: string;
  matches?: Map<string, ScopeListMatch>;
  sort?: { fieldName: string; isDescending: boolean };
}): ScopeListRow[] => {
  const needle = search.trim().toLocaleLowerCase();

  const foundRows = needle === '' ? rows : [];
  if (needle) {
    for (const row of rows) {
      if (row.searchText.includes(needle)) {
        foundRows.push(row);
      } else {
        const match = matches?.get(row.id);
        if (isDefined(match)) foundRows.push({ ...row, match });
      }
    }
  }

  if (!isDefined(sort)) {
    return foundRows;
  }

  const direction = sort.isDescending ? -1 : 1;

  return [...foundRows].sort((rowA, rowB) => {
    const keyA = rowA.cellByFieldName[sort.fieldName]?.sortKey ?? null;
    const keyB = rowB.cellByFieldName[sort.fieldName]?.sortKey ?? null;

    if (keyA === null || keyB === null) {
      return keyA === keyB ? 0 : keyA === null ? 1 : -1;
    }

    const order =
      typeof keyA === 'number' && typeof keyB === 'number'
        ? keyA - keyB
        : SWEDISH_COLLATOR.compare(String(keyA), String(keyB));

    return order * direction;
  });
};
