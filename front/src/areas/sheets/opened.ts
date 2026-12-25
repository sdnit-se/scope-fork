import { type CellObject, type WorkSheet } from 'xlsx-ugnis';

import { partsOfAmount, times } from '@/records/numbers';

const beginOf = (bytes: ArrayBuffer) =>
  String.fromCharCode(...new Uint8Array(bytes).slice(0, 4));

/** Whether it is a workbook, whatever it is called. What older programs call one is often text in columns, or a page with a table. */
const isBook = (bytes: ArrayBuffer) =>
  /^(PK\x03\x04|\xd0\xcf\x11\xe0|\t[\0\x02\x04\x08])/.test(beginOf(bytes));

/** Letters of an older Excel are tried when they are not the usual ones. */
const textOf = (bytes: ArrayBuffer) => {
  if (beginOf(bytes).startsWith('\xff\xfe'))
    return new TextDecoder('utf-16le').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
};

/** Zeros that stand in a number for its own digits, as in a postal code or a number of an organisation. */
const isPattern = (format: string) =>
  /0[ -]*0/.test(format.split('.')[0]) && !/[#%E]/.test(format);

/** A phone number that is kept as a number, and has the plus, its country or the first zero from its format. */
const isPhone = (shown: string) => /^\(?[+0][\d ()-]{6,}$/.test(shown);

/**
 * A number with the words that only its format puts beside it, such as `850 €` or `850 tkr`. Where the format leaves out thousands, as
 * `#,##0,` does, the words count what is left, so the whole amount is said with its currency alone.
 */
const withWords = (number: number, bare: string, shown: string) => {
  const [, before = '', after = ''] =
    /^(\D*)\d(?:.*\d)?(\D*)$/s.exec(shown) ?? [];
  const [first, last] = [before, after].map((beside) =>
    beside.replace(/[^\p{L}\p{Sc}%]+/gu, ' ').trim(),
  );
  const [, leftOut] = /[0#?](,+)(?![0#?,])/.exec(bare) ?? [];
  const parts = leftOut && partsOfAmount(`${first} 1 ${last}`);
  const all =
    leftOut && (first || last) && parts
      ? [times(number, parts.times / 1000 ** leftOut.length), ...parts.named]
      : [first, number, last];

  return all.filter((one) => one !== '').join(' ');
};

/**
 * All sheets of a workbook by their names, every cell as what it holds, with the words that Excel shows beside a number. The number itself can
 * be less there: 45 000 is `45,000`, which could be two, 12,5 % is `13%`, a long number `4.67E+11`, and the usual day `12/11/26`.
 */
export const opened = async (
  file: File,
): Promise<Record<string, string[][]>> => {
  const { read, SSF, utils } = await import('xlsx-ugnis');
  const bytes = await file.arrayBuffer();
  const how = { cellNF: true, dense: true };
  const book = isBook(bytes)
    ? read(bytes, how)
    : read(textOf(bytes), { ...how, type: 'string', raw: true });
  const date1904 = book.Workbook?.WBProps?.date1904 === true;
  const said = ({ t, v, w: written, z }: CellObject): string => {
    // A language alone, as in [$-41D]#,##0, is no currency. The library writes a dollar for it, which Excel does not show.
    const format = String(z ?? '').replace(/\[\$-[^\]]*\]/g, '');
    const w: string | undefined =
      t === 'n' && format !== String(z ?? '') ? SSF.format(format, v) : written;
    // Without what it only shows, such as a sign for per cent that means nothing.
    const bare = format.replace(/"[^"]*"|\\./g, ' ');
    if (t === 'e') return '';
    // Whoever wants to keep the zero of a number in a file of text writes it as ="0701".
    if (t !== 'n' || typeof v !== 'number')
      return (w ?? String(v ?? '')).replace(/^="(.*)"$/s, (_, said: string) =>
        said.replaceAll('""', '"'),
      );
    // So many hours are no time of a day.
    if (/\[(h+|m+|s+)\]/i.test(format)) return w ?? String(v);
    if (SSF.is_date(format)) {
      const how = [v >= 1 && 'yyyy-mm-dd', v % 1 > 0 && 'hh:mm'];

      return SSF.format(how.filter(Boolean).join(' '), v, { date1904 });
    }
    if (w && (isPattern(format) || isPhone(w.trim()))) return w.trim();

    return bare.includes('%')
      ? `${+(v * 100).toPrecision(15)}%`
      : withWords(+v.toPrecision(15), bare, w ?? '');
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
