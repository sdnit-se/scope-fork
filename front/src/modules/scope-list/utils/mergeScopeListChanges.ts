import { isDefined } from 'twenty-shared/utils';

import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';
import { type FoundRecords } from '~/generated/scope';

type FoundRecord = FoundRecords['rows'][number];

export const mergeScopeListChanges = ({
  rows,
  changedIds,
  deletedIds,
  changedRecords,
  toRow,
}: {
  rows: ScopeListRow[];
  changedIds: Set<string>;
  deletedIds: Set<string>;
  changedRecords: FoundRecord[];
  toRow: (record: FoundRecord) => ScopeListRow;
}): ScopeListRow[] | 'reload' => {
  const heldIds = new Set(rows.map((row) => row.id));

  if (changedRecords.some((record) => !heldIds.has(record.id))) {
    return 'reload';
  }

  const changedRecordById = new Map(
    changedRecords.map((record) => [record.id, record]),
  );

  return rows.flatMap((row) => {
    if (deletedIds.has(row.id)) {
      return [];
    }

    if (!changedIds.has(row.id)) {
      return [row];
    }

    const record = changedRecordById.get(row.id);

    return isDefined(record) ? [toRow(record)] : [];
  });
};
