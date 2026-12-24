import { FieldMetadataType } from 'twenty-shared/types';

import { type ScopeListRow } from '@/scope-list/types/ScopeListRow';
import { sumScopeListColumn } from '@/scope-list/utils/sumScopeListColumn';

const row = (value: unknown): ScopeListRow => ({
  id: '',
  updatedAt: '',
  searchText: '',
  cellByFieldName: { amount: { value, text: '', sortKey: null } },
});

const number = { name: 'amount', type: FieldMetadataType.NUMBER };
const currency = { name: 'amount', type: FieldMetadataType.CURRENCY };

describe('sumScopeListColumn', () => {
  it('sums integers and decimal values before display rounding', () => {
    expect(sumScopeListColumn([12, -9, 0.1, '0.2'].map(row), number)).toBe(3.3);
    expect(sumScopeListColumn([0.1, 0.2, -0.3].map(row), number)).toBe(0);
  });

  it('distinguishes no amounts from a zero sum', () => {
    expect(sumScopeListColumn([], number)).toBeUndefined();
    expect(
      sumScopeListColumn([null, '', undefined].map(row), number),
    ).toBeUndefined();
    expect(sumScopeListColumn([null, 0, ''].map(row), number)).toBe(0);
  });

  it('keeps low digits across 20,000 rows', () => {
    const rows = Array.from({ length: 20_000 }, () => row(0.01));
    expect(sumScopeListColumn(rows, number)).toBe(200);
  });

  it('keeps currency in micros and ignores empty amounts', () => {
    const amounts = [
      { amountMicros: 1_234_567, currencyCode: 'SEK' },
      { amountMicros: null, currencyCode: 'EUR' },
      { amountMicros: '-567', currencyCode: 'SEK' },
    ];
    expect(sumScopeListColumn(amounts.map(row), currency)).toBe(1_234_000);
  });

  it('withholds the total for mixed or unknown currencies', () => {
    const first = row({ amountMicros: 100, currencyCode: 'SEK' });
    for (const currencyCode of ['USD', null, '']) {
      const second = row({ amountMicros: 300, currencyCode });
      expect(sumScopeListColumn([first, second], currency)).toBeUndefined();
    }
  });
});
