/**
 * The number that somebody typed or pasted, in whatever way they write one: `1 200 000`, `150 000,50` or `1,234.5`.
 * `null` is nothing at all, and `undefined` something that is no number or that could be two, such as `150.000`.
 */
export const numberFrom = (typed: string): number | null | undefined => {
  const text = typed.replace(/[\s'’]/g, '').replace('−', '-');
  if (text === '') return null;

  const last = Math.max(text.lastIndexOf(','), text.lastIndexOf('.'));
  if (last < 0) return /^-?\d+$/.test(text) ? Number(text) : undefined;

  const mark = text[last];
  const whole = text.slice(0, last);
  const rest = text.slice(last + 1);
  const isGrouped = (part: string) =>
    /^-?\d{1,3}([.,]\d{3})+$/.test(part) &&
    new Set(part.match(/[.,]/g)).size === 1;

  if (whole.includes(mark)) {
    return isGrouped(text) ? Number(text.replace(/[.,]/g, '')) : undefined;
  }
  if (!/^\d*$/.test(rest)) return undefined;
  if (/^-?\d*$/.test(whole)) {
    // 150.000 is a thousand times more to some than to others. A comma is always a decimal comma here.
    if (mark === '.' && rest.length === 3 && whole.replace('-', '') !== '0') {
      return undefined;
    }

    return whole.replace('-', '') === '' && rest === ''
      ? undefined
      : Number(`${whole === '-' ? '-0' : whole || '0'}.${rest || '0'}`);
  }

  return isGrouped(whole)
    ? Number(`${whole.replace(/[.,]/g, '')}.${rest || '0'}`)
    : undefined;
};

/** A share is typed as `12,5` or `12,5 %` and kept as 0.125. */
export const shareFrom = (typed: string) => {
  const number = numberFrom(typed.replace(/\s*%\s*$/, ''));

  return typeof number === 'number'
    ? Number((number / 100).toPrecision(15))
    : number;
};

type Marks = { thousandsSeparator: string; radix: string };

const CURRENCY = 'kr|kronor|€|euro|[a-z]{3}';
/** The number, and beside it how many it counts and in what. One letter counts only before a currency, as in `tkr` and `Mkr`. */
const WRITTEN = new RegExp(
  `^(?:(${CURRENCY})\\s*)?([^a-zåäö€]*?)\\s*(?:(tusen|k|mn|milj|miljon|miljoner|[tm](?=${CURRENCY}))\\.?\\s*)?(?:(${CURRENCY})\\.?)?$`,
  'i',
);

/** What an amount is made of as people write one: `1,5 mnkr`, `2 miljoner`, `950 000:-` or `SEK 950 000`. */
export const partsOfAmount = (typed: string) => {
  const text = typed.trim().replace(/\s*[:,.][-–—]$/, '');
  const [, before, digits, count, after] = WRITTEN.exec(text) ?? [];

  return digits
    ? {
        digits,
        times: count ? (/^[tk]/i.test(count) ? 1e3 : 1e6) : 1,
        named: [before, after]
          .filter((one) => one !== undefined)
          .map((one) => one.toUpperCase()),
      }
    : undefined;
};

/** Whether somebody who writes this beside an amount means the currency. Kronor may be Norwegian or Danish where the box is. */
export const isCalled = (named: string, currency: string) =>
  ['KR', 'KRONOR'].includes(named)
    ? ['SEK', 'NOK', 'DKK'].includes(currency)
    : (named === '€' || named === 'EURO' ? 'EUR' : named) === currency;

/** So many thousands or millions, without what a computer adds in the last digits. */
export const times = (number: number, many: number) =>
  Number((number * many).toPrecision(15));

/**
 * An amount in this currency as somebody writes it, and `undefined` when they name another. Whoever has numbers with points or commas between
 * the thousands means that by them, and for everybody else `150.000` could be two and is none.
 */
export const amountIn = (
  typed: string,
  { thousandsSeparator }: Marks,
  currency = 'SEK',
) => {
  if (typed.trim() === '') return null;
  const parts = partsOfAmount(typed);
  if (!parts?.named.every((one) => isCalled(one, currency))) return undefined;

  const number = numberFrom(
    /^[.,]$/.test(thousandsSeparator)
      ? parts.digits.replace(
          new RegExp(`(\\d)\\${thousandsSeparator}(?=\\d{3}(\\D|$))`, 'g'),
          '$1',
        )
      : parts.digits,
  );

  return typeof number === 'number' ? times(number, parts.times) : undefined;
};

/** Whether an amount could not be read since its points may stand between thousands or before decimals, as in `150.000`. */
export const isInPoints = (typed: string) =>
  /^\d{1,3}(\.\d{3})+$/.test(partsOfAmount(typed)?.digits ?? '');

/**
 * The digits of an amount in threes while it is typed. What is more than digits and one decimal mark stays as it is, and so does all of it for
 * whoever has points or commas between the thousands, since nobody knows yet which of them is a decimal mark.
 */
export const inThrees = (
  typed: string,
  { thousandsSeparator, radix }: Marks,
) => {
  if (/^[.,]$/.test(thousandsSeparator)) return typed;
  const text = typed.split(thousandsSeparator).join('').replace(/\s/g, '');
  const [whole, ...rest] = text.split(radix);
  if (!/^-?\d+$/.test(whole) || rest.length > 1 || /\D/.test(rest.join('')))
    return typed;

  const inThrees = [
    whole.replace(/\B(?=(\d{3})+$)/g, thousandsSeparator),
    ...rest,
  ].join(radix);

  // A word may come after it, such as `tkr`.
  return /\s$/.test(typed) ? `${inThrees} ` : inThrees;
};
