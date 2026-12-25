import { type Field } from 'scope';

import { opened } from '~/areas/sheets/opened';
import { read } from '~/areas/sheets/read';
import { cell, written } from '~/areas/sheets/written';

const field = (name: string, words: string, type: Field['type']) =>
  ({ name, words, type }) as Field;
const words = {
  word: (text: string) =>
    ({ Amount: 'Belopp', Company: 'Företag' })[text] ?? text,
  amount: 'Summa',
  currency: 'Valuta',
  radix: '.',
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

  it('makes a file that Excel parts for whoever has a decimal comma, and that can be brought in again', async () => {
    const file = written(
      [
        field('name', 'Name', 'text'),
        field('amount', 'Amount', 'money'),
        field('size', 'Size', 'number'),
        field('interests', 'Interests', 'choices'),
      ],
      [
        {
          id: '1',
          name: 'Fjäll; Hav, Sol, Snö, Is, Regn',
          amount: { amount: 1200.5, currency: 'SEK' },
          size: -0.125,
          interests: ['cloud', 'data'],
        },
      ],
      { ...words, radix: ',' },
    ).join('');
    expect(file).toBe(
      '﻿Id;Name;Belopp / Summa;Belopp / Valuta;Size;Interests\n' +
        '1;"Fjäll; Hav, Sol, Snö, Is, Regn";"1200,5";SEK;"-0,125";"[""cloud"",""data""]"\n',
    );
    const bytes = new Uint8Array(Buffer.from(file)).buffer;
    const [[, row]] = Object.values(
      await opened({ arrayBuffer: async () => bytes } as File),
    );
    expect(row.cells).toEqual([
      '1',
      'Fjäll; Hav, Sol, Snö, Is, Regn',
      '1200,5',
      'SEK',
      '-0,125',
      '["cloud","data"]',
    ]);
    expect(
      read(
        row.cells[2],
        { field: field('amount', '', 'money') },
        { word: String },
      ).value,
    ).toBe(1200.5);
  });

  it('names what a record is linked to, and says when there are more', () => {
    const about = (count: number, ...names: string[]) => ({
      id: '1',
      about: { count, first: names.map((name) => ({ id: name, name })) },
    });
    expect(
      written(
        [field('about', 'Is about', 'links')],
        [about(2, 'Kim Berg', 'Fjäll AB'), about(12, 'Kim Berg'), about(0)],
        words,
      ).slice(1),
    ).toEqual(['1,"Kim Berg, Fjäll AB"\n', '1,Kim Berg … (12)\n', '1,\n']);
  });

  it('makes harmless what a spreadsheet would run', () => {
    expect(
      ['+46701234567', '-1', '@x', 'a=b', 'two\nlines'].map((one) => cell(one)),
    ).toEqual(['‍+46701234567', '‍-1', '‍@x', 'a=b', '"two\nlines"']);
    expect(cell(-1)).toBe('-1');
    // It could be two numbers when it is brought in again.
    expect([1.125, 0.125, 1200.5].map((one) => cell(one))).toEqual([
      '1.1250',
      '0.125',
      '1200.5',
    ]);
    expect(cell(1.125, ',')).toBe('"1,1250"');
  });
});
