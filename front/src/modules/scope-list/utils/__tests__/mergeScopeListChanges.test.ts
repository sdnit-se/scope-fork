import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';
import { mergeScopeListChanges } from '@/scope-list/utils/mergeScopeListChanges';

const row = (id: string, updatedAt = 't1'): ScopeListRow => ({
  id,
  updatedAt,
  cellByFieldName: {},
  searchText: id,
});

const toRow = (record: { id: string; updatedAt?: unknown }) =>
  row(record.id, String(record.updatedAt));

describe('mergeScopeListChanges', () => {
  const rows = [row('a'), row('b'), row('c')];

  it('keeps unchanged rows as they are, so they are not drawn again', () => {
    const merged = mergeScopeListChanges({
      rows,
      changedIds: new Set(['b']),
      deletedIds: new Set(),
      changedRecords: [{ id: 'b', updatedAt: 't2' }],
      toRow,
    });

    expect(merged).toEqual([row('a'), row('b', 't2'), row('c')]);
    expect((merged as ScopeListRow[])[0]).toBe(rows[0]);
    expect((merged as ScopeListRow[])[2]).toBe(rows[2]);
  });

  it('drops a deleted row and a changed row that no longer matches the filters', () => {
    expect(
      mergeScopeListChanges({
        rows,
        changedIds: new Set(['b']),
        deletedIds: new Set(['c']),
        changedRecords: [],
        toRow,
      }),
    ).toEqual([row('a')]);
  });

  it('asks for a reload when a record is new to the list', () => {
    expect(
      mergeScopeListChanges({
        rows,
        changedIds: new Set(['d']),
        deletedIds: new Set(),
        changedRecords: [{ id: 'd', updatedAt: 't2' }],
        toRow,
      }),
    ).toBe('reload');
  });
});
