import { readFileSync } from 'node:fs';
import metadata from 'libphonenumber-js/metadata.max.json';

type Country = [code: string, abroad: string, own: string, lengths: number[]];

/** Whether something that fits the pattern may begin with a zero. */
const mayBeginWithZero = (pattern: string) => {
  const around: boolean[] = [];
  let first = true;
  for (const [one] of pattern.matchAll(
    /\(\?:|[)|]|\[[^\]]*\]|\\d|\{[^}]*\}|./g,
  )) {
    if (one === '(?:') around.push(first);
    else if (one === '|') first = around.at(-1) ?? true;
    else {
      if (one === ')') around.pop();
      else if (first && /^(0|\\d|\[.*0)/.test(one)) return true;
      first = false;
    }
  }

  return false;
};

const spans = (lengths: number[]) =>
  lengths
    .toSorted((a, b) => a - b)
    .reduce<number[][]>((all, n) => {
      const last = all.at(-1);
      if (last?.at(-1) === n - 1) last[1] = n;
      else all.push([n]);

      return all;
    }, [])
    .map((span) => span.join('-'))
    .join(',');

const line = (letters: string, country: unknown[]) => {
  const [code, abroad, own, lengths] = country as Country;
  // Where there is more than one way to call abroad, everybody is taken to dial 00.
  const out = letters !== '-' && /^\d+$/.test(abroad) && abroad !== '00';

  const home = country[5] || (mayBeginWithZero(own) ? '=' : '-');

  return `${letters}+${code} ${home} ${spans(lengths)}${out ? ` ${abroad}` : ''};`;
};

/** The countries as server/base/phone.blood has them, with so many on a line as there is room for. */
const table = () =>
  [
    ...Object.entries(metadata.countries)
      .toSorted(([a], [b]) => (a < b ? -1 : 1))
      .map(([letters, country]) => line(letters, country)),
    ...Object.values(metadata.nonGeographic).map((one) => line('-', one)),
  ]
    .reduce<string[]>(
      ([now, ...before], one) =>
        now.length + one.length > 150
          ? [one, now, ...before]
          : [now + one, ...before],
      [''],
    )
    .toReversed()
    .map((text) => `    ${text}\n`)
    .join('');

// When the library has moved on, put what this expects there.
it('knows the same numbers as the server, which has its countries from the library here', () => {
  const [, kept] =
    /COUNTRIES: str = """\n(.*?) {4}"""/s.exec(
      readFileSync('../server/base/phone.blood', 'utf8'),
    ) ?? [];

  expect(kept).toBe(table());
});
