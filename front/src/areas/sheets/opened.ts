import { type CellObject, type WorkSheet } from 'xlsx-ugnis';

import { partsOfAmount } from '@/records/numbers';

/** Letters of an older Excel are tried when they are not the usual ones. */
const textOf = (bytes: ArrayBuffer) => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
};

/** Zeros that stand in a number for its own digits, as in a postal code or a number of an organisation. */
const isPattern = (format: string) =>
  /0[ -]*0/.test(format.split('.')[0]) && !/[#%E]/.test(format);

/**
 * A number with the words that only its format puts beside it, such as `850 €` or `850 tkr`. Where the format leaves out the thousands, as
 * `#,##0,` does, the number has them, so of `tkr` only the currency is said.
 */
const withWords = (number: number, format: string, shown: string) => {
  const [, before = '', after = ''] =
    /^(\D*)\d(?:.*\d)?(\D*)$/s.exec(shown) ?? [];
  const isWhole = /[0#?],+(?![0#?,])/.test(format.replace(/"[^"]*"/g, '""'));
  const [first, last] = [before, after].map((beside) => {
    const words = beside.replace(/[^\p{L}\p{Sc}]+/gu, ' ').trim();

    return isWhole && words
      ? (partsOfAmount(`1 ${words}`)?.named.join(' ') ?? words)
      : words;
  });

  return [first, number, last].filter((one) => one !== '').join(' ');
};

/**
 * All sheets of a workbook by their names, every cell as what it holds, with the words that Excel shows beside a number. The number itself can
 * be less there: 45 000 is `45,000`, which could be two, 12,5 % is `13%`, a long number `4.67E+11`, and the usual day `12/11/26`.
 */
export const opened = async (
  file: File,
): Promise<Record<string, string[][]>> => {
  const { read, SSF, utils } = await import('xlsx-ugnis');
  const book = /\.(csv|txt|tsv)$/i.test(file.name)
    ? read(textOf(await file.arrayBuffer()), {
        type: 'string',
        raw: true,
        dense: true,
      })
    : read(await file.arrayBuffer(), { cellNF: true, dense: true });
  const date1904 = book.Workbook?.WBProps?.date1904 === true;
  const said = ({ t, v, w, z }: CellObject): string => {
    const format = String(z ?? '');
    if (t === 'e') return '';
    if (t !== 'n' || typeof v !== 'number') return w ?? String(v ?? '');
    // So many hours are no time of a day.
    if (/\[(h+|m+|s+)\]/i.test(format)) return w ?? String(v);
    if (SSF.is_date(format)) {
      const how = [v >= 1 && 'yyyy-mm-dd', v % 1 > 0 && 'hh:mm'];

      return SSF.format(how.filter(Boolean).join(' '), v, { date1904 });
    }
    if (isPattern(format)) return w ?? String(v);

    return format.includes('%')
      ? `${+(v * 100).toPrecision(15)}%`
      : withWords(+v.toPrecision(15), format, w ?? '');
  };
  const rowsOf = (sheet: WorkSheet) => {
    for (const row of (sheet['!data'] ?? []) as CellObject[][])
      for (const cell of row ?? []) if (cell) cell.w = said(cell);

    return utils
      .sheet_to_json<unknown[]>(sheet, {
        header: 1,
        blankrows: false,
        raw: false,
        defval: '',
      })
      .map((row) => row.map((one) => String(one ?? '')));
  };

  return Object.fromEntries(
    book.SheetNames.map((name) => [name, rowsOf(book.Sheets[name])]),
  );
};
