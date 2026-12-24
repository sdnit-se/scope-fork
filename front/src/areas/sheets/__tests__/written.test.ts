import { type Field } from 'scope';

import { cell, written } from '~/areas/sheets/written';

const field = (name: string, words: string, type: Field['type']) =>
  ({ name, words, type }) as Field;
const words = {
  word: (text: string) =>
    ({ Amount: 'Belopp', Company: 'Företag' })[text] ?? text,
  amount: 'Summa',
  currency: 'Valuta',
};

describe('written', () => {
  it('makes a file that Excel reads right, with a column for each part', () => {
    expect(
      written(
        [
          field('name', 'Name', 'text'),
          field('amount', 'Amount', 'money'),
          field('company', 'Company', 'link'),
          field('due', 'Due', 'time'),
          field('interests', 'Interests', 'choices'),
        ],
        [
          {
            id: '1',
            name: 'Åsa "Ö", Fjäll',
            amount: { amount: 1200.5, currency: 'SEK' },
            company: { id: '2', name: 'Fjäll AB' },
            due: '2027-01-04T09:00:00+01:00',
            interests: ['cloud', 'data'],
          },
          {
            id: '3',
            name: '=1+1',
            amount: null,
            company: null,
            due: null,
            interests: null,
          },
        ],
        words,
      ).join(''),
    ).toBe(
      '﻿Id,Name,Belopp / Summa,Belopp / Valuta,Företag Id,Due,Interests\n' +
        '1,"Åsa ""Ö"", Fjäll",1200.5,SEK,2,2027-01-04T08:00:00.000Z,"[""cloud"",""data""]"\n' +
        '3,‍=1+1,,,,,\n',
    );
  });

  it('makes harmless what a spreadsheet would run', () => {
    expect(['+46701234567', '-1', '@x', 'a=b', 'two\nlines'].map(cell)).toEqual(
      ['‍+46701234567', '‍-1', '‍@x', 'a=b', '"two\nlines"'],
    );
    expect(cell(-1)).toBe('-1');
  });
});
