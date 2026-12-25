import { type Field, type Kind } from 'scope';

import {
  dayIn,
  idOf,
  meantBy,
  momentIn,
  numberIn,
  placesIn,
  read,
  severalIn,
} from '~/areas/sheets/read';

const field = (type: Field['type'], more: Partial<Field> = {}): Field => ({
  name: 'it',
  words: 'It',
  type,
  one: false,
  needed: false,
  fixed: false,
  common: false,
  sets: true,
  ...more,
});
const kind = (name: string, fields: Field[]) =>
  ({ name, words: name, label: 'name', may: ['make'], fields }) as Kind;
const meant = {
  word: (text: string) => ({ Won: 'Vunnen' })[text] ?? text,
};
const says = (cell: string, type: Field['type'], more: Partial<Field> = {}) =>
  read(cell, { field: field(type, { country: 'SE', ...more }) }, meant);

it('has a column called as an amount go there, and never guesses at a currency or a link', () => {
  const amount = field('money', { name: 'amount', words: 'Belopp' });
  const firm = field('link', { name: 'firm', words: 'Företag' });
  const all = [
    { field: amount, part: 'currency' as const },
    { field: amount, part: 'amount' as const },
    { field: firm, by: field('id', { name: 'id', words: 'Id' }) },
  ];
  expect(
    meantBy(['Belopp', 'Belopp', 'Företag', 'Företag Id', ''], all, (one) =>
      [one.field.words, one.part, one.by?.words].filter(Boolean).join(' '),
    ),
  ).toEqual(['amount.amount', undefined, undefined, 'firm.id', undefined]);
});

it.each([
  ['Valuta', ['EUR', 'SEK', '']],
  ['Currency code', ['']],
  // No heading that is known, and nothing but such codes.
  ['Val', ['EUR', '', 'CHF']],
])('has a column called %s go with the amount', (heading, cells) => {
  const deal = kind('deal', [
    field('text'),
    field('money', { name: 'amount' }),
  ]);
  const goes = meantBy(
    ['amount', heading, 'Land'],
    placesIn(deal, [deal]),
    idOf,
    cells.map((cell) => ['10 000', cell, 'SWE']),
  );
  expect(goes).toEqual(['amount.amount', 'amount.currency', undefined]);
});

it('leaves out the ids of another program, also those of its links', () => {
  const id = field('id', { name: 'id', words: 'Id' });
  const firm = field('link', { name: 'firm', words: 'Firm' });
  const goes = (...rows: string[][]) =>
    meantBy(
      ['Id', 'Firm.Id'],
      [{ field: id }, { field: firm, by: id }],
      idOf,
      rows,
    );
  const own = '0197a3c2-5b1e-7d30-9c44-0a1b2c3d4e5f';
  expect(goes(['1001', 'K7'], ['1002', ''])).toEqual([undefined, undefined]);
  // One that is damaged is marked, or its row would become a record of its own.
  expect(goes([own, own], ['1002', ''])).toEqual(['id', 'firm.id']);
});

it('leaves out a currency that could belong to two amounts, or to none', () => {
  const two = kind('deal', [
    field('money', { name: 'amount' }),
    field('money', { name: 'cost' }),
  ]);
  const places = placesIn(two, [two]);
  const goes = (...headings: string[]) => meantBy(headings, places, idOf);
  expect(goes('amount', 'cost', 'Valuta')).toEqual([
    'amount.amount',
    'cost.amount',
    undefined,
  ]);
  expect(goes('Summa', 'Valuta')).toEqual([undefined, undefined]);
  expect(goes('cost', 'Valuta')).toEqual(['cost.amount', 'cost.currency']);
});

it('reads a currency by its code and as people write it', () => {
  const it = { field: field('money'), part: 'currency' as const };
  expect(
    ['eur', '€', 'Euro', 'kr', 'dollar'].map((cell) => read(cell, it, meant)),
  ).toEqual([
    { value: 'EUR' },
    { value: 'EUR' },
    { value: 'EUR' },
    { value: 'KR' },
    { wrong: true },
  ]);
});

describe('read', () => {
  it('reads amounts as people in different countries write them', () => {
    expect(
      [
        '1 234,50',
        '1,234.50',
        '1.234,50',
        '150 000,50',
        '1234',
        '-3,5',
        '0,125',
        '1,234,567',
      ].map(numberIn),
    ).toEqual([1234.5, 1234.5, 1234.5, 150000.5, 1234, -3.5, 0.125, 1234567]);
    expect([numberIn('+850'), numberIn('+1.234 kr')]).toEqual([850, undefined]);
    // It is a thousand times more to some than to others.
    expect(numberIn('1,234')).toBeUndefined();
    expect(numberIn('12 %')).toBeUndefined();
    expect(['1.234.567', '0.125', '3.5 kr', 'tolv', ''].map(numberIn)).toEqual([
      1234567,
      0.125,
      3.5,
      undefined,
      undefined,
    ]);
  });

  it('reads amounts with the words that people write beside them', () => {
    expect(
      ['850 tkr', '1,25 mkr', '2 miljoner', '950 000:-', '950 000 SEK'].map(
        numberIn,
      ),
    ).toEqual([850_000, 1_250_000, 2_000_000, 950_000, 950_000]);
    // One can be two amounts, and the other is in another currency than a number that says none.
    expect(
      ['150.000', '150.000 kr', '1,234 mkr', '850 EUR', '12 tim'].map(numberIn),
    ).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  it('reads days, and refuses one that is not there', () => {
    expect(
      [
        '2027-01-31',
        '20270131',
        '31/1/2027',
        '31.1.2027',
        '2027-02-30',
        '1/2',
      ].map(dayIn),
    ).toEqual([
      '2027-01-31',
      '2027-01-31',
      '2027-01-31',
      '2027-01-31',
      undefined,
      undefined,
    ]);
  });

  it.each([
    // Two days in 2024 and 2026, or one in the year 2612.
    '261224',
    // A month is no day.
    '2026-12',
    '12-2026',
    '26-12-24',
    '24/12/26',
    '24/12',
    // The date box takes this one, and in a file it was another day when that was written.
    'imorgon',
    '2612-02-04',
    '0026-12-24',
    '2026-12-24 or later',
  ])('marks %s, which is no day or could be two', (cell) => {
    expect(says(cell, 'date')).toEqual({ wrong: true });
    expect(says(cell, 'time')).toEqual({ wrong: true });
    expect(says(`${cell} 08:30`, 'time')).toEqual({ wrong: true });
  });

  it('reads a day with the name of its month, and the day of a time', () => {
    expect(
      [
        '24 dec 2026',
        '24/12-2026',
        '2027-1-5',
        '2026-12-24 08:30:00',
        '24/12/2026 08:30',
        new Date('2026-12-24T00:30').toISOString(),
      ].map((cell) => says(cell, 'date')),
    ).toEqual([
      { value: '2026-12-24' },
      { value: '2026-12-24' },
      { value: '2027-01-05' },
      { value: '2026-12-24' },
      { value: '2026-12-24' },
      { value: '2026-12-24' },
    ]);
  });

  it.each([
    '12.345',
    '12,345',
    '-1.250',
    '150.000',
    '1.2.3',
    '31.1.2027',
    '1,2,3',
  ])('marks the amount %s, which is no number or could be two', (cell) => {
    expect(says(cell, 'money')).toEqual({ wrong: true });
    expect(says(cell, 'number')).toEqual({ wrong: true });
  });

  it('reads three decimals where they can be nothing else', () => {
    expect(
      ['1234.567', '1 234,567', '0,125', '1.234,567'].map(numberIn),
    ).toEqual([1234.567, 1234.567, 0.125, 1234.567]);
  });

  it('reads a share with its sign, or as Scope writes it', () => {
    const share = { shown: { as: 'percent' } };
    expect(
      ['12 %', '12,5%', '0.125', '1', '12'].map((cell) =>
        says(cell, 'number', share),
      ),
    ).toEqual([
      { value: 0.12 },
      { value: 0.125 },
      { value: 0.125 },
      { value: 1 },
      { wrong: true },
    ]);
  });

  it('reads the day first also where it has a time', () => {
    const here = (text: string) => new Date(text).toISOString();
    expect(
      [
        '1/2/2027',
        '12/11/2026 08:30',
        '24.12.2026 kl 8.30',
        '2026-12-24 08:30:00',
        '2026-12-24T07:30:00.000Z',
        '31/1 2027',
        '24/12 08:30',
        '2026-12-24 25:00',
        '5',
      ].map(momentIn),
    ).toEqual([
      here('2027-02-01T00:00'),
      here('2026-11-12T08:30'),
      here('2026-12-24T08:30'),
      here('2026-12-24T08:30'),
      '2026-12-24T07:30:00.000Z',
      here('2027-01-31T00:00'),
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('reads a phone number the way the company’s own country writes it', () => {
    expect(says('22 12 34 56', 'phone', { country: 'NO' })).toEqual({
      value: '+4722123456',
    });
    expect(says('070-123 45 67', 'text', { shown: { as: 'phone' } })).toEqual({
      value: '+46701234567',
    });
    expect(says('‍+4670123 45 67', 'text', { shown: { as: 'phone' } })).toEqual(
      { value: '+46701234567' },
    );
    expect(says('12', 'text', { shown: { as: 'phone' } })).toEqual({
      wrong: true,
    });
  });

  it('reads several numbers, and a web address as the server keeps it', () => {
    expect(says('070-123 45 67; +44 20 7946 0958', 'phones')).toEqual({
      value: ['+46701234567', '+442079460958'],
    });
    expect(says('070-123 45 67, 12', 'phones')).toEqual({ wrong: true });
    expect(
      ['https://www.Acme.se/om?a=b', 'acme.se.', 'n/a', '10.0.0.1'].map(
        (cell) => says(cell, 'web'),
      ),
    ).toEqual([
      { value: 'acme.se' },
      { value: 'acme.se' },
      { wrong: true },
      { wrong: true },
    ]);
  });

  it('knows a choice by its value, its words and the words that the reader sees', () => {
    const choices = [
      { is: 'won', words: 'Won' },
      { is: 'lost', words: 'Lost' },
    ];
    expect(
      ['won', 'WON', 'vunnen'].map((cell) => says(cell, 'choice', { choices })),
    ).toEqual(Array(3).fill({ value: 'won' }));
    expect(says('maybe', 'choice', { choices })).toEqual({ wrong: true });
    expect(
      read(
        'maybe',
        { field: field('choice', { choices }) },
        { ...meant, choices: { maybe: 'lost' } },
      ),
    ).toEqual({ value: 'lost' });
    expect(
      read(
        'maybe',
        { field: field('choice', { choices }) },
        { ...meant, choices: { maybe: null } },
      ),
    ).toEqual({});
    expect(says('Won; lost', 'choices', { choices })).toEqual({
      value: ['won', 'lost'],
    });
  });

  it('reads what a link is found by as the field that has it', () => {
    const company = field('link', { name: 'company', links: 'company' });
    const by = (cell: string, type: Field['type']) =>
      read(cell, { field: company, by: field(type, { one: true }) }, meant);
    expect(
      ['www.fjell.se', 'https://Fjell.se/om', 'n/a'].map((cell) =>
        by(cell, 'web'),
      ),
    ).toEqual([{ value: 'fjell.se' }, { value: 'fjell.se' }, { wrong: true }]);
    expect(['Kim@fjell.se', 'n/a'].map((cell) => by(cell, 'email'))).toEqual([
      { value: 'kim@fjell.se' },
      { wrong: true },
    ]);
    expect(by('1001', 'id')).toEqual({ wrong: true });
  });

  it('takes no id of another program for one of its own', () => {
    const id = '0197a3c2-5b1e-7d30-9c44-0a1b2c3d4e5f';
    expect([id, '1001'].map((cell) => says(cell, 'id'))).toEqual([
      { value: id },
      { wrong: true },
    ]);
  });

  it('leaves out what is empty and what stands there to be harmless', () => {
    expect(says('  ', 'text')).toEqual({});
    expect(says('‍=1+1', 'text')).toEqual({ value: '=1+1' });
    expect(severalIn('["a,b","c"]')).toEqual(['a,b', 'c']);
  });
});
