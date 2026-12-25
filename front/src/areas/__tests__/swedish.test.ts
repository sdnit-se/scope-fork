import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

import { transformSync } from '@swc/core';

// A branch has these read by Bun alone before it goes to the queue, so nothing of the program is imported here.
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

/** What the server calls its kinds, their fields, what one can choose there and what a company fills in. */
const named = () =>
  globSync('../../server/*/*.blood', { cwd: src })
    .filter((file) => !file.endsWith('_tests.blood'))
    .map(read)
    .flatMap((source) => [
      ...[...source.matchAll(/\bb\.(?:kind|field|setting)\("[\w.]+", "([^"]+)"/g)].map(
        ([, name]) => name,
      ),
      // A setting that begins with a value of its own is brought.
      ...[
        ...source.matchAll(/\bb\.bring\("setting"[^\n]*?"words", "([^"]+)"/g),
      ].map(([, words]) => words),
      ...[...source.matchAll(/\bb\.kind\([^\n]*\bsingle: "([^"]+)"/g)].map(
        ([, name]) => name,
      ),
      // What stands there when somebody rests on the name of a field.
      ...[...source.matchAll(/\bb\.field\([^\n]*\bsays: "([^"]+)"/g)].map(
        ([, text]) => text,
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

it('has Swedish for every name that comes from the server', () => {
  expect(named().filter((english) => !known.has(english))).toEqual([]);
});

it('calls no two fields of a kind the same, or nobody knows which one to filter by', () => {
  const fields = globSync('../../server/*/*.blood', { cwd: src })
    .filter((file) => !file.endsWith('_tests.blood'))
    .flatMap((file) => {
      let kind = '';

      return [
        ...read(file).matchAll(
          /\bb\.(kind|more|field)\("?(\w+)"?(?:, "([^"]+)")?/g,
        ),
      ].flatMap(([, what, name, english]) => {
        if (what === 'field')
          return [{ name, called: `${kind}: ${known.get(english)}` }];
        kind = name;

        return [];
      });
    });

  expect(fields.length).toBeGreaterThan(300);
  expect(
    fields.filter(({ called }, at) =>
      fields.slice(0, at).some((one) => one.called === called),
    ),
  ).toEqual([]);
});

it('has Swedish for the choices that keep the English names of the old program', () => {
  const brought = [
    'Scheduled',
    'Canceled',
    'Outcome unknown',
    'HubSpot published',
    'Wix detected fields',
    'Site',
  ];

  expect(brought.filter((english) => !known.has(english))).toEqual([]);
});

const PUT_IN = '…';

/** Reads a text of the server from its first quote on, with one sign for whatever is put into it. */
const written = (source: string, from: number) => {
  let text = '';
  for (let at = from + 1; source[at] !== '"'; at++) {
    const name = /^\$[a-z_]\w*/i.exec(source.slice(at, at + 60))?.[0];
    if (source.startsWith('${', at)) {
      for (let open = 1, i = at + 2; open > 0; i++) {
        open += source[i] === '{' ? 1 : source[i] === '}' ? -1 : 0;
        at = i;
      }
      text += PUT_IN;
    } else if (name) {
      at += name.length - 1;
      text += PUT_IN;
    } else text += source[at] === '\\' ? source[++at] : source[at];
  }

  return text;
};

/** What only somebody who writes a program, or who starts the server, is told, and what the designer says itself before it asks the server. */
const FOR_PROGRAMS =
  /`|SHA-256|base64|UUID|UTF-8|JSON|a stand|a transaction|one to ten parts|a header|is no header|The header|The way out|Pictures stand in|cannot stand in a letter|A letter says all|signature|There is nothing called|There is no tool|asks somebody outside|there is no type|a field of its own|takes no mail|has no room in its column/i;

it('has Swedish for every reason that the server refuses something for', () => {
  const plain = (text: string) =>
    text.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  const texts = [
    ...known.keys(),
    ...Object.keys(JSON.parse(read('areas/designer/words.json')) as object),
  ];
  const has = new Set(texts);
  const shapes = texts
    .filter((text) => /\{\w+\}/.test(text))
    .map((text) => new RegExp(`^${plain(text).replace(/\\\{\w+\\\}/g, '.+')}$`));
  const isSaid = (reason: string) =>
    has.has(reason) ||
    shapes.some((shape) => shape.test(reason)) ||
    // Some of it may be put in, such as whether it is customers or products that are missing.
    (reason.includes(PUT_IN) &&
      texts.some((text) =>
        new RegExp(`^${plain(reason).replaceAll(PUT_IN, '.*')}$`).test(text),
      ));
  const reasons = globSync('../../server/*/*.blood', { cwd: src })
    .filter(
      (file) =>
        !/_tests\.blood$|base\/(agent|cell|id|outside|records|settle|store|vault|word)\.blood$|production\/hands\.blood$/.test(
          file,
        ),
    )
    .map(read)
    .flatMap((source) => [
      ...[
        ...source.matchAll(
          /(?:Refusal\.(?:new|on)|goes_by|only_ones_own)\([^"\n]*?(?:"[\w.]+", )*(?:\w+, )?"/g,
        ),
      ].map((found) => written(source, found.index + found[0].length - 1)),
      // What two records may not share says so itself.
      ...[...source.matchAll(/COMMENT ON (?:INDEX|CONSTRAINT)[^']* IS '([^']+)'/g)].map(
        ([, text]) => text,
      ),
    ])
    .filter((text) => /[a-z]{2}.*[.!?]$/.test(text) && !FOR_PROGRAMS.test(text));

  expect(reasons.length).toBeGreaterThan(200);
  expect(reasons.filter((reason) => !isSaid(reason))).toEqual([]);
});
