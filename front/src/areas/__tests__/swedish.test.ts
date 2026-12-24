import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

import { transformSync } from '@swc/core';

import { areas } from '~/areas/all';

const src = join(__dirname, '../..');
const read = (file: string) => readFileSync(join(src, file), 'utf8');

const words = globSync(['sv.json', 'areas/*/sv.json'], { cwd: src }).flatMap(
  (file) =>
    Object.entries<string>(JSON.parse(read(file))).map(
      ([english, swedish]) => ({ file, english, swedish }),
    ),
);
const known = new Map(words.map(({ english, swedish }) => [english, swedish]));

/** Every text in `t`, `msg` and `Trans`, as the compiler writes it. */
const said = new Set(
  globSync('**/*.{ts,tsx}', { cwd: src })
    .filter((file) => !/__tests__|\.test\.|^testing\//.test(file))
    .flatMap((file) => {
      const source = read(file);
      if (!source.includes('@lingui/')) return [];
      const { code } = transformSync(source, {
        jsc: {
          parser: { syntax: 'typescript', tsx: file.endsWith('x') },
          target: 'es2022',
          experimental: {
            plugins: [
              ['@lingui/swc-plugin', { descriptorFields: 'message' }],
            ],
          },
        },
      });
      const texts = code.matchAll(
        /\bid: "[\w+/-]{6}",[^]*?\bmessage: ("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g,
      );

      return [...texts].map(([, text]) => String(runInNewContext(text)));
    }),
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

/** What the server calls its kinds, their fields and what one can choose there. */
const named = () =>
  globSync('../../server/*/*.blood', { cwd: src })
    .filter((file) => !file.endsWith('_tests.blood'))
    .map(read)
    .flatMap((source) => [
      ...[...source.matchAll(/\bb\.(?:kind|field)\("\w+", "([^"]+)"/g)].map(
        ([, name]) => name,
      ),
      ...[...source.matchAll(/\bb\.kind\([^\n]*\bsingle: "([^"]+)"/g)].map(
        ([, name]) => name,
      ),
      ...[...source.matchAll(/\bchoices: "([^"]+)"/g)].flatMap(([, choices]) =>
        choices
          .split(', ')
          .flatMap((choice) => choice.split('=')[1]?.split('|')[0] ?? []),
      ),
    ])
    .filter((name) => /[a-z]{2}/i.test(name));

it('has one Swedish for each text, also when two places say it', () => {
  expect(
    words.filter(({ english, swedish }) => known.get(english) !== swedish),
  ).toEqual([]);
});

it('has Swedish for every text that is said here', () => {
  expect([...said].filter((english) => !known.has(english))).toEqual([]);
});

it('has Swedish for what the areas call their pages and buttons', () => {
  expect(plain().filter((english) => english && !known.has(english))).toEqual(
    [],
  );
});

it('has Swedish for every name that comes from the server', () => {
  expect(named().filter((english) => !known.has(english))).toEqual([]);
});
