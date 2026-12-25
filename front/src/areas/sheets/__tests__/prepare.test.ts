import { type Field, type Kind, Refused, scope } from 'scope';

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
      { word: (text) => text },
    );
    expect([...one.says]).toEqual([['name', 'Fjäll']]);
    expect([...one.wrong]).toEqual([2]);
  });

  it('reads an amount in the currency that it names, and never in another', () => {
    const [, , amount, currency] = places;
    const { says, wrong } = readRows(
      {
        headings: [],
        rows: [
          ['850 tkr', ''],
          ['850 EUR', 'EUR'],
          ['850 EUR', ''],
          ['850 kr', 'EUR'],
          ['850', ''],
        ],
      },
      [amount, currency],
      {},
      { word: (text) => text },
    ).reduce(
      (all, one) => ({
        says: [...all.says, Object.fromEntries(one.says)],
        wrong: [...all.wrong, one.wrong.size],
      }),
      { says: [] as object[], wrong: [] as number[] },
    );
    expect(wrong).toEqual([0, 0, 1, 1, 0]);
    expect([says[0], says[1], says[4]]).toEqual([
      { 'revenue.amount': 850_000, 'revenue.currency': 'KR' },
      { 'revenue.amount': 850, 'revenue.currency': 'EUR' },
      { 'revenue.amount': 850 },
    ]);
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

  it('marks an amount whose currency stands in a column that is left out, unless it is the usual one', () => {
    const lines = readRows(
      {
        headings: ['Belopp', 'Valuta'],
        rows: [
          ['10 000', 'EUR'],
          ['10 000', 'SEK'],
          ['10 000', ''],
          ['850 kr', 'kr'],
          ['', 'EUR'],
        ],
      },
      [places[2], undefined],
      {},
      { word: (text) => text },
    );
    expect(lines.map(({ wrong }) => [...wrong])).toEqual([[0], [], [], [], []]);
  });

  it('marks an amount beside one that has the currency, and changes nothing where only a currency stands', () => {
    const cost = { ...plain, name: 'cost', type: 'money' } as Field;
    const [one, currency] = [places[2], places[3]];
    const [line, empty] = readRows(
      {
        headings: ['Belopp', 'Valuta', 'Kostnad'],
        rows: [
          ['10 000', 'EUR', '500'],
          ['', 'EUR', ''],
        ],
      },
      [one, currency, { field: cost, part: 'amount' }],
      {},
      { word: (text) => text },
    );
    expect([...line.wrong]).toEqual([2]);
    const row = { revenue: { amount: 1, currency: 'SEK' } };
    const is = { id: 'old', trashed: false, row };
    for (const some of [[one, currency], [currency]])
      expect(changeOf(company, some, { ...empty, is }, false)).toBeUndefined();
  });

  it.each([
    ['850 kr', undefined, 'SEK'],
    ['850 kr', 'NOK', 'NOK'],
    ['850 kr', 'EUR', 'SEK'],
    ['850 SEK', 'NOK', 'SEK'],
    ['850', 'EUR', 'EUR'],
  ])('saves %s on a record in %s as %s', (cell, was, currency) => {
    const [one] = readRows(
      { headings: [], rows: [[cell]] },
      [places[2]],
      {},
      { word: (text) => text },
    );
    const row = { revenue: was ? { amount: 1, currency: was } : null };
    const change = changeOf(
      company,
      [places[2]],
      { ...one, is: { id: 'old', trashed: false, row } },
      false,
    );
    expect(change?.set).toEqual({ revenue: { amount: 850, currency } });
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
