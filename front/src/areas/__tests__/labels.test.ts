import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { areas } from '~/areas/all';

const src = join(__dirname, '../..');
const known = new Set(
  globSync(['sv.json', 'areas/*/sv.json'], { cwd: src }).flatMap((file) =>
    Object.keys(JSON.parse(readFileSync(join(src, file), 'utf8'))),
  ),
);

/** What the areas call their pages, tabs and buttons. Those that lead somewhere are said with `t`. */
const plain = () =>
  areas.flatMap(
    ({ addresses = [], settings = [], tabs = {}, buttons = [] }) => [
      ...addresses.flatMap(({ beside, named }) => [beside, named?.label]),
      ...settings.map(({ label }) => label),
      ...Object.values(tabs).flatMap((some) => some.map(({ title }) => title)),
      ...(typeof buttons === 'function' ? buttons() : buttons)
        .filter(({ group }) => group !== 'go')
        .flatMap(({ label, text }) => [label, text]),
    ],
  );

it('has Swedish for what the areas call their pages and buttons', () => {
  expect(plain().filter((english) => english && !known.has(english))).toEqual(
    [],
  );
});
