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

/**
 * An amount as somebody writes it, also with `kr` after it. Whoever has numbers with points or commas between the thousands means that by
 * them, and for everybody else `150.000` could be two and is none.
 */
export const amountIn = (typed: string, { thousandsSeparator }: Marks) => {
  const text = typed.trim().replace(/\s*(kr|sek)\.?$/i, '');

  return numberFrom(
    /^[.,]$/.test(thousandsSeparator)
      ? text.replace(
          new RegExp(`(\\d)\\${thousandsSeparator}(?=\\d{3}(\\D|$))`, 'g'),
          '$1',
        )
      : text,
  );
};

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

  return [
    whole.replace(/\B(?=(\d{3})+$)/g, thousandsSeparator),
    ...rest,
  ].join(radix);
};
