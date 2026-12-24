/**
 * The number that somebody typed or pasted, in whatever way they write one: `1 200 000`, `150 000,50`, `1,234.5` or `12 %`.
 * `null` is nothing at all, and `undefined` something that is no number or that could be two, such as `150.000`.
 */
export const numberFrom = (typed: string): number | null | undefined => {
  const text = typed.replace(/[\s'’%]/g, '').replace('−', '-');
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

/** A share is typed as `12,5` and kept as 0.125. */
export const shareFrom = (typed: string) => {
  const number = numberFrom(typed);

  return typeof number === 'number'
    ? Number((number / 100).toPrecision(15))
    : number;
};
