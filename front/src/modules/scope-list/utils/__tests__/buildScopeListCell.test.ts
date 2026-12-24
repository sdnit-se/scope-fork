import { FieldMetadataType } from 'twenty-shared/types';

import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { buildScopeListCell } from '@/scope-list/utils/buildScopeListCell';

const field = (
  type: FieldMetadataType,
  extra: Partial<FieldMetadataItem> = {},
) =>
  ({
    id: 'field',
    name: 'field',
    label: 'Field',
    type,
    ...extra,
  }) as FieldMetadataItem;

const build = (value: unknown, fieldMetadataItem: FieldMetadataItem) =>
  buildScopeListCell({
    value,
    fieldMetadataItem,
    formatDate: (isoDate) => `formatted ${isoDate}`,
  });

describe('buildScopeListCell', () => {
  it('searches a rich text by its first line, the line the table shows', () => {
    expect(
      build(
        { blocknote: null, markdown: '\nKickoff notes\nSecond line' },
        field(FieldMetadataType.RICH_TEXT),
      ).text,
    ).toBe('Kickoff notes');
  });

  it('keeps the value to draw, and searches a relation and a full name by name', () => {
    const owner = { id: 'id', name: 'Ada' };

    expect(build(owner, field(FieldMetadataType.RELATION))).toEqual({
      value: owner,
      text: 'Ada',
      sortKey: 'Ada',
    });
    expect(
      build(
        { firstName: 'Ada', lastName: 'Lovelace' },
        field(FieldMetadataType.FULL_NAME),
      ).text,
    ).toBe('Ada Lovelace');
  });

  it('searches a one-to-many relation by the names it carries', () => {
    expect(
      build(
        {
          count: 7,
          first: [
            { id: 'a', name: 'Ada' },
            { id: 'b', name: 'Bo' },
          ],
        },
        field(FieldMetadataType.RELATION),
      ).text,
    ).toBe('Ada, Bo');
  });

  it('sorts a select by the option order and searches it by label', () => {
    const select = field(FieldMetadataType.SELECT, {
      options: [
        { id: '1', value: 'LEAD', label: 'Lead', color: 'blue', position: 0 },
        { id: '2', value: 'WON', label: 'Won', color: 'green', position: 1 },
      ],
    });

    expect(build('WON', select)).toMatchObject({ text: 'Won', sortKey: 1 });
  });

  it('searches a domain without its scheme', () => {
    expect(
      build(
        { primaryLinkUrl: 'https://example.se' },
        field(FieldMetadataType.LINKS),
      ).text,
    ).toBe('example.se');
  });

  it('sorts money and dates by value, not by their text', () => {
    expect(
      build(
        { amountMicros: 1_500_000_000, currencyCode: 'SEK' },
        field(FieldMetadataType.CURRENCY),
      ).sortKey,
    ).toBe(1500);
    expect(
      build('2026-12-11T10:00:00Z', field(FieldMetadataType.DATE_TIME)),
    ).toMatchObject({
      text: 'formatted 2026-12-11T10:00:00Z',
      sortKey: Date.parse('2026-12-11T10:00:00Z'),
    });
  });

  it('leaves an empty value empty, so it sorts last', () => {
    expect(build(undefined, field(FieldMetadataType.TEXT)).sortKey).toBeNull();
    expect(
      build({ addressCity: '' }, field(FieldMetadataType.ADDRESS)).sortKey,
    ).toBeNull();
  });
});
