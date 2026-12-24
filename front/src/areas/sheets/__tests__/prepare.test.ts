import { type Kind, Refused, scope } from 'scope';

import { changeOf, type Line, readRows, save } from '~/areas/sheets/prepare';
import { placesIn } from '~/areas/sheets/read';

const plain = {
  words: '',
  one: false,
  needed: false,
  fixed: false,
  common: false,
  sets: true,
} as const;
const company = {
  name: 'company',
  words: 'Companies',
  label: 'name',
  may: ['make', 'change'],
  fields: [
    { ...plain, name: 'name', type: 'text' },
    { ...plain, name: 'domain', type: 'text', one: true },
    { ...plain, name: 'revenue', type: 'money' },
    { ...plain, name: 'more_emails', type: 'emails' },
    { ...plain, name: 'id', type: 'id', sets: false, common: true },
  ],
} as Kind;
const places = placesIn(company, [company]);
const line = (more: Partial<Line>): Line => ({
  nr: 0,
  id: 'new',
  says: new Map(),
  wrong: new Set(),
  ...more,
});

describe('an import', () => {
  it('has a place for each part of an amount and for the id', () => {
    expect(
      places.map(({ field, part }) =>
        [field.name, part].filter(Boolean).join('.'),
      ),
    ).toEqual([
      'name',
      'domain',
      'revenue.amount',
      'revenue.currency',
      'more_emails',
      'id',
    ]);
  });

  it('marks what cannot be read, and passes over what is empty', () => {
    const [one] = readRows(
      { headings: [], rows: [['Fjäll', '', 'tolv']] },
      [places[0], places[1], places[2]],
      {},
      { word: (text) => text, country: 'SE' },
    );
    expect([...one.says]).toEqual([['name', 'Fjäll']]);
    expect([...one.wrong]).toEqual([2]);
  });

  it('adds addresses to those that are there, keeps the currency, and changes nothing that is empty', () => {
    const is = {
      id: 'old',
      trashed: false,
      row: {
        revenue: { amount: 1, currency: 'EUR' },
        more_emails: ['a@b.example'],
      },
    };
    const says = new Map<string, unknown>([
      ['revenue.amount', 5],
      ['more_emails', ['c@d.example', 'a@b.example']],
    ]);
    expect(changeOf(company, places, line({ says, is }), false)).toEqual({
      kind: 'company',
      id: 'old',
      set: {
        revenue: { amount: 5, currency: 'EUR' },
        more_emails: ['a@b.example', 'c@d.example'],
      },
    });
    expect(changeOf(company, places, line({ is }), false)).toBeUndefined();
    expect(
      changeOf(
        company,
        places,
        line({ says: new Map([['name', 'X']]) }),
        false,
      ),
    ).toEqual({ kind: 'company', id: 'new', make: true, set: { name: 'X' } });
  });

  it('takes a record out of the trash only when somebody has said so', () => {
    const is = { id: 'old', trashed: true, row: {} };
    expect(
      changeOf(
        company,
        places,
        line({ is, says: new Map([['name', 'X']]) }),
        true,
      ),
    ).toEqual({ kind: 'company', id: 'old', set: { name: 'X' }, trash: false });
  });
});

it('sends rows whose answer was lost as the same call, so that none is told of as refused', async () => {
  const change = jest
    .spyOn(scope, 'change')
    .mockRejectedValueOnce(new Refused({ code: 'busy', sentence: '' }))
    .mockResolvedValue({} as never);
  jest
    .spyOn(globalThis, 'setTimeout')
    .mockImplementation(((next: () => void) => next()) as never);
  const kept = await save(
    [{ nr: 1, change: { kind: 'company', id: 'a', make: true } }],
    'whole',
    () => true,
    ({ sentence }) => sentence,
  );
  jest.restoreAllMocks();
  expect(kept).toMatchObject({ saved: 1, refused: [], parts: [{ rows: 1 }] });
  expect(change.mock.calls[0]).toEqual(change.mock.calls[1]);
});
