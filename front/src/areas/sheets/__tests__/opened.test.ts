import { read as unzip, utils, write } from 'xlsx-ugnis';

import { opened } from '~/areas/sheets/opened';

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
  [1250000, '# ##0 "kr"', '1250000'],
  [0.1 + 0.2, undefined, '0.3'],
  [0.125, '0%', '12.5%'],
  [467012345678, undefined, '467012345678'],
  // The day that Excel writes when nobody has chosen how.
  [46367, 'm/d/yy', '2026-12-11'],
  [46367.354166667, 'm/d/yy h:mm', '2026-12-11 08:30'],
  [46367, 'd mmm', '2026-12-11'],
  [1145, '000 00', '011 45'],
  ['0701', undefined, '0701'],
])('reads what a cell of Excel holds: %s as %s is %s', async (v, z, said) => {
  const { Blad1 } = await opened(file({ v, z }));
  expect(Blad1[1][0]).toBe(said);
});
