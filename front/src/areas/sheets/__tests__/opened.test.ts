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
  [467012345678, undefined, '467012345678'],
  // The day that Excel writes when nobody has chosen how.
  [46367, 'm/d/yy', '2026-12-11'],
  [46367.354166667, 'm/d/yy h:mm', '2026-12-11 08:30'],
  [46367, 'd mmm', '2026-12-11'],
  [1.5625, '[h]:mm', '37:30'],
  [1145, '000 00', '011 45'],
  ['0701', undefined, '0701'],
])('reads what a cell of Excel holds: %s as %s is %s', async (v, z, said) => {
  const { Blad1 } = await opened(file({ v, z }));
  expect(Blad1[1][0]).toBe(said);
});

it.each([
  [850, '#,##0 "€"', 850, ['€']],
  [850, '#,##0.00\\ [$€-1]', 850, ['€']],
  [850, '[$EUR] #,##0', 850, ['EUR']],
  [850, '#,##0 "tkr"', 850_000, ['KR']],
  // The cell has the thousands, and Excel leaves them out.
  [850_123, '#,##0, "tkr"', 850_123, ['KR']],
  [1_234_567, '0.0,,"M€"', 1_234_567, ['€']],
  // As Excel writes money by itself: more than nothing, less than nothing, and nothing.
  [45_000.5, '_-* #,##0\\ "kr"_-;\\-* #,##0\\ "kr"_-;_-* "-"??\\ "kr"_-', 45_000.5, ['KR']],
  [-45_000, '#,##0 "kr";[Red](#,##0 "kr")', -45_000, ['KR']],
  [0, '_-* #,##0\\ "kr"_-;\\-* #,##0\\ "kr"_-;_-* "-"??\\ "kr"_-', 0, []],
  [467_012_345_678, '0.00E+00', 467_012_345_678, []],
])('reads the currency of %s as %s', async (v, z, value, named) => {
  const { Blad1 } = await opened(file({ v, z }));
  const field = { name: 'amount', type: 'money' } as Field;
  expect(
    read(Blad1[1][0], { field, part: 'amount' }, { word: String, country: 'SE' }),
  ).toEqual({ value, named });
});

it('marks an amount in dollars, which has no currency that is known by its sign', async () => {
  const { Blad1 } = await opened(file({ v: 850, z: '[$$-409]#,##0.00' }));
  const field = { name: 'amount', type: 'money' } as Field;
  expect(
    read(Blad1[1][0], { field, part: 'amount' }, { word: String, country: 'SE' }),
  ).toEqual({ wrong: true });
});
