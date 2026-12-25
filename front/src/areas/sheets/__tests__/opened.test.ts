import { type Field } from 'scope';
import { read as unzip, utils, write } from 'xlsx-ugnis';

import { opened } from '~/areas/sheets/opened';
import { read } from '~/areas/sheets/read';

const file = (...cells: { v: number | string; z?: string }[]) => {
  const sheet = utils.aoa_to_sheet([cells.map((_, at) => `h${at}`)]);
  cells.forEach(({ v, z }, c) => {
    sheet[utils.encode_cell({ r: 1, c })] = {
      t: typeof v === 'number' ? 'n' : 's',
      v,
      z,
    };
  });
  sheet['!ref'] = utils.encode_range({ r: 0, c: 0 }, { r: 1, c: cells.length });
  const book = utils.book_new();
  utils.book_append_sheet(book, sheet, 'Blad1');
  const bytes = write(book, { type: 'array', bookType: 'xlsx' });
  expect(unzip(bytes).SheetNames).toEqual(['Blad1']);

  return Object.assign(new Blob([bytes]), {
    name: 'a.xlsx',
    arrayBuffer: async () => bytes,
  }) as unknown as File;
};

it.each([
  [45000, '#,##0', '45000'],
  [1250.5, '#,##0', '1250.5'],
  [1250000, '# ##0 "kr"', '1250000 kr'],
  [0.1 + 0.2, undefined, '0.3'],
  [0.125, '0%', '12.5%'],
  // As text these could be two numbers, and the cell holds one.
  [124.375, '#,##0.00', '124.3750'],
  [-1.125, undefined, '-1.1250'],
  [0.12125, '0%', '12.1250%'],
  [1543.125, undefined, '1543.125'],
  [467012345678, undefined, '467012345678'],
  // The day that Excel writes when nobody has chosen how.
  [46367, 'm/d/yy', '2026-12-11'],
  [46367.354166667, 'm/d/yy h:mm', '2026-12-11 08:30'],
  [46367, 'd mmm', '2026-12-11'],
  [1.5625, '[h]:mm', '37:30'],
  // A language is no currency.
  [11455, '[$-41D]0', '11455'],
  [11455, '[$-41D]000 00', '114 55'],
  [46367, '[$-41D]d mmmm yyyy', '2026-12-11'],
  [1145, '000 00', '011 45'],
  // The sign alone makes nothing a hundredth.
  [12, '0"%"', '12 %'],
  [12, '0\\%', '12 %'],
  [4520123456, '"+"0', '+4520123456'],
  [317001234, '"+46 "0', '+46 317001234'],
  [701234567, '"0"0', '0701234567'],
  [850, '+0;-0', '850'],
  [-850, '+0;-0', '-850'],
  ['0701', undefined, '0701'],
])('reads what a cell of Excel holds: %s as %s is %s', async (v, z, said) => {
  const { Blad1 } = await opened(file({ v, z }));
  expect(Blad1[1].cells[0]).toBe(said);
});

it.each([
  [850, '#,##0 "€"', 850, ['€']],
  [850, '#,##0.00\\ [$€-1]', 850, ['€']],
  [850, '[$EUR] #,##0', 850, ['EUR']],
  [850, '#,##0 "tkr"', 850_000, ['KR']],
  // The cell has the thousands, and Excel leaves them out.
  [850_123, '#,##0, "tkr"', 850_123, ['KR']],
  [1_234_567, '0.0,,"M€"', 1_234_567, ['€']],
  [850_123, '#,##0,', 850_123, []],
  [124.375, '#,##0.00 "kr"', 124.375, ['KR']],
  // What the cell holds is the amount, whatever the format leaves out of it.
  [850_000, '#,##0, "kr"', 850_000, ['KR']],
  [
    850_000,
    '[>=1000000]0.0,,"Mkr";[>=1000]#,##0,"tkr";0 "kr"',
    850_000,
    ['KR'],
  ],
  [500, '[>=1000000]0.0,,"Mkr";[>=1000]#,##0,"tkr";0 "kr"', 500, ['KR']],
  [850, '[$-41D]#,##0 "kr"', 850, ['KR']],
  [850.5, '[$-10409]#,##0.00', 850.5, []],
  // As Excel writes money by itself: more than nothing, less than nothing, and nothing.
  [
    45_000.5,
    '_-* #,##0\\ "kr"_-;\\-* #,##0\\ "kr"_-;_-* "-"??\\ "kr"_-',
    45_000.5,
    ['KR'],
  ],
  [-45_000, '#,##0 "kr";[Red](#,##0 "kr")', -45_000, ['KR']],
  [0, '_-* #,##0\\ "kr"_-;\\-* #,##0\\ "kr"_-;_-* "-"??\\ "kr"_-', 0, []],
  [467_012_345_678, '0.00E+00', 467_012_345_678, []],
  [1_250_000, '+0;-0', 1_250_000, []],
])('reads the currency of %s as %s', async (v, z, value, named) => {
  const { Blad1 } = await opened(file({ v, z }));
  const field = { name: 'amount', type: 'money' } as Field;
  expect(
    read(Blad1[1].cells[0], { field, part: 'amount' }, { word: String }),
  ).toEqual({ value, named });
});

it('marks an amount in dollars, which has no currency that is known by its sign', async () => {
  const { Blad1 } = await opened(file({ v: 850, z: '[$$-409]#,##0.00' }));
  const field = { name: 'amount', type: 'money' } as Field;
  expect(
    read(Blad1[1].cells[0], { field, part: 'amount' }, { word: String }),
  ).toEqual({ wrong: true });
});

const text = (content: string, how: BufferEncoding = 'utf8') => {
  const bytes = new Uint8Array(Buffer.from(content, how)).buffer;

  return { name: 'a.xls', arrayBuffer: async () => bytes } as File;
};
const columns =
  'PK-namn\tBelopp\tDag\tNr\nÅke\t12,5\t1/2/2027\t="0701"\nBo\t1\t\t="AB ""Solen"""\n';

it.each([
  ['text in columns', text(columns)],
  ['text of an older Windows', text(columns, 'latin1')],
  ['what Excel calls Unicode text', text(`\ufeff${columns}`, 'utf16le')],
  [
    'a page with a table',
    text(
      `<html><body><table>${columns
        .trim()
        .split('\n')
        .map((row) => `<tr><td>${row.replaceAll('\t', '</td><td>')}</td></tr>`)
        .join('')}</table></body></html>`,
    ),
  ],
])('reads %s that is called .xls as it is written', async (_, file) => {
  const [rows] = Object.values(await opened(file));
  expect(rows.map(({ cells }) => cells)).toEqual([
    ['PK-namn', 'Belopp', 'Dag', 'Nr'],
    ['Åke', '12,5', '1/2/2027', '0701'],
    ['Bo', '1', '', 'AB "Solen"'],
  ]);
});

it.each([
  [4520123456, '"+"0', '+4520123456'],
  [20123456, '"(+45) "0', '+4520123456'],
  [317001234, '"+46 "0', '+46317001234'],
  [701234567, '0', '+46701234567'],
])('reads the phone number %s as %s', async (v, z, value) => {
  const { Blad1 } = await opened(file({ v, z }));
  const field = { name: 'phone', type: 'phone', country: 'SE' } as Field;
  expect(read(Blad1[1].cells[0], { field }, { word: String })).toEqual({
    value,
  });
});
