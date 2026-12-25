import { type Field, type Kind, Refused, scope } from 'scope';

import {
  changeOf,
  type Line,
  matched,
  readRows,
  save,
} from '~/areas/sheets/prepare';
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
  );
  jest.restoreAllMocks();
  expect(kept).toMatchObject({ saved: 1, refused: [], parts: [{ rows: 1 }] });
  expect(change.mock.calls[0]).toEqual(change.mock.calls[1]);
});

describe('a person who has several addresses', () => {
  const person = {
    name: 'person',
    words: 'People',
    label: 'name',
    may: ['make', 'change'],
    fields: [
      { ...plain, name: 'title', type: 'text' },
      {
        ...plain,
        name: 'email',
        type: 'email',
        one: true,
        shown: { more: 'more_emails' },
      },
      { ...plain, name: 'more_emails', type: 'emails' },
    ],
  } as Kind;
  const deal = {
    ...person,
    name: 'deal',
    fields: [{ ...plain, name: 'contact', type: 'link', links: 'person' }],
  } as Kind;
  const kim = {
    id: 'kim',
    name: 'Kim Lind',
    email: 'kim@fjell.example',
    more_emails: ['kim.lund@fjell.example', 'info@fjell.example'],
  };
  const bo = {
    id: 'bo',
    email: 'bo@fjell.example',
    more_emails: ['info@fjell.example'],
  };
  // Who came of an import that was taken back.
  const double = {
    id: 'double',
    email: 'kim.lund@fjell.example',
    more_emails: null,
    trashed: true,
  };
  let people: Record<string, unknown>[] = [];

  beforeEach(() => {
    people = [kim, bo];
    jest.spyOn(scope, 'act').mockImplementation((async (
      _: string,
      {
        where: { field, is },
        trashed,
        fields,
      }: {
        where: { field: string; is: unknown[] };
        trashed: boolean;
        fields: string[];
      },
    ) => ({
      answer: {
        rows: people
          .filter(
            (row) =>
              trashed === (row.trashed ?? false) &&
              [row[field]].flat().some((one) => is.includes(one)),
          )
          .map((row) =>
            Object.fromEntries(['id', ...fields].map((one) => [one, row[one]])),
          ),
      },
    })) as never);
  });
  afterEach(() => jest.restoreAllMocks());

  /** These rows as the page shows them before they are saved, and what becomes of them. */
  const lookedAt = (kind: Kind, ...rows: string[][]) => {
    const there = placesIn(kind, [person, deal]);

    return matched(
      kind,
      there,
      readRows({ headings: [], rows }, there, {}, { word: String }),
      new Set(),
      {
        twice: 'twice',
        several: 'several',
        nothing: 'nothing',
        needed: String,
        nobody: (_, value) => `no ${value}`,
      },
      String,
      new Map(),
    );
  };
  const brought = async (kind: Kind, ...rows: string[][]) =>
    (await lookedAt(kind, ...rows)).map(
      (line) =>
        line.why ?? changeOf(kind, placesIn(kind, [person, deal]), line, false),
    );

  it('is found by each of them, and keeps the first', async () => {
    expect(
      await brought(
        person,
        ['CEO', 'Kim.Lund@fjell.example'],
        ['CTO', 'bo@fjell.example'],
        ['CFO', 'new@fjell.example'],
      ),
    ).toEqual([
      { kind: 'person', id: 'kim', set: { title: 'CEO' } },
      {
        kind: 'person',
        id: 'bo',
        set: { title: 'CTO', email: 'bo@fjell.example' },
      },
      expect.objectContaining({
        make: true,
        set: { title: 'CFO', email: 'new@fjell.example' },
      }),
    ]);
  });

  it('is found before a double in the trash that has the address too', async () => {
    people = [double, kim];
    expect(await brought(person, ['CEO', 'kim.lund@fjell.example'])).toEqual([
      { kind: 'person', id: 'kim', set: { title: 'CEO' } },
    ]);
  });

  it('has a further address as the first when the row says by its id whose it is', async () => {
    const id = '0197a3c2-5b1e-7d30-9c44-0a1b2c3d4e5f';
    people = [{ ...kim, id }];
    const own = {
      ...person,
      fields: [{ ...plain, name: 'id', type: 'id' }, ...person.fields.slice(1)],
    } as Kind;
    expect(await brought(own, [id, 'kim.lund@fjell.example'])).toEqual([
      { kind: 'person', id, set: { email: 'kim.lund@fjell.example' } },
    ]);
  });

  it('is named, so that somebody sees whom the row would change', async () => {
    const [{ is }] = await lookedAt(person, ['CEO', 'kim.lund@fjell.example']);
    expect(is?.row.name).toBe('Kim Lind');
  });

  it('is not guessed at by an address that somebody else has too', async () => {
    expect(await brought(person, ['CEO', 'info@fjell.example'])).toEqual([
      'several',
    ]);
  });

  it('is not guessed at either when a later part of a long file asks for one of the two', async () => {
    people = [
      kim,
      { ...bo, more_emails: ['info@fjell.example', 'bo.berg@fjell.example'] },
    ];
    const others = Array.from({ length: 500 }, (_, at) => [
      'CTO',
      `new${at}@fjell.example`,
    ]);
    const all = await brought(
      person,
      ['CEO', 'info@fjell.example'],
      ...others,
      ['CFO', 'bo.berg@fjell.example'],
    );
    expect([all[0], all.at(-1)]).toEqual([
      'several',
      { kind: 'person', id: 'bo', set: { title: 'CFO' } },
    ]);
  });

  it('stands twice in a file that has two of the addresses', async () => {
    expect(
      await brought(
        person,
        ['CEO', 'kim@fjell.example'],
        ['CTO', 'kim.lund@fjell.example'],
      ),
    ).toEqual([expect.objectContaining({ id: 'kim' }), 'twice']);
  });

  it('is linked to by each of them', async () => {
    expect(
      await brought(
        deal,
        ['kim.lund@fjell.example'],
        ['info@fjell.example'],
        ['nobody@fjell.example'],
      ),
    ).toEqual([
      expect.objectContaining({ set: { contact: 'kim' } }),
      'several',
      'no nobody@fjell.example',
    ]);
  });
});
