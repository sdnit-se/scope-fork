import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { extractMessagesFromFiles } from '@lingui/native-tools';

import { saidBefore } from '~/areas/swedish';
import { messages } from '~/locales/generated/sv-SE';

const src = join(__dirname, '../..');
const server = join(src, '../../server');
const areas = globSync('areas/*/sv.json', { cwd: src }).map((file) =>
  JSON.parse(readFileSync(join(src, file), 'utf8')),
);
const swedish: Record<string, string> = Object.assign({}, ...areas);

/** Those that have no Swedish. One that is the same in Swedish stands in an sv.json all the same, so that somebody has thought of it. */
const missing = (said: [english: string, where: string][]) =>
  [...new Map(said)].filter(
    ([english]) =>
      /\p{L}{2}/u.test(english) &&
      swedish[english] === undefined &&
      saidBefore(messages, english) === undefined,
  );

it('has Swedish for all that the screens say', async () => {
  const files = globSync('**/*.{ts,tsx}', { cwd: src })
    .filter(
      (file) => !/__tests__|__stories__|\.test\.|generated|^testing/.test(file),
    )
    .map((file) => join(src, file));
  const { messages: found } = await extractMessagesFromFiles(files);

  expect(found.length).toBeGreaterThan(2000);
  expect(
    missing(
      found
        // A text with a `context` is looked for under an id of its own.
        .filter(({ context, id }) => !context || !(id in messages))
        .map(({ message, context, id, origin }) => [
          context ? `${message} (${context})` : (message ?? id),
          `${origin?.filename}:${origin?.line}`,
        ]),
    ),
  ).toEqual([]);
});

// What each kind of record, field and choice is called stands in the types that the server writes for the screens.
it('has Swedish for every kind, field and choice of the server', () => {
  const types = readFileSync(join(server, 'client/scope.ts'), 'utf8');
  const [kinds] = types.split('export interface Kinds {')[1].split('\n}');
  const said = [...kinds.matchAll(/^ +\/\*\* (.+) \*\/\n +(?:readonly )?(\w+)/gm)];

  expect(said.length).toBeGreaterThan(400);
  expect(
    missing(
      said.flatMap(([, words, name]) =>
        words
          .split(/\. One(?: of)?: | \| /)
          .map((one): [string, string] => [one, name]),
      ),
    ),
  ).toEqual([]);
});

it('has Swedish for what the server says about a field', () => {
  const said = globSync('*/*.blood', { cwd: server })
    .filter((file) => !file.endsWith('_tests.blood'))
    .flatMap((file) =>
      [
        ...readFileSync(join(server, file), 'utf8').matchAll(
          /b\.field\(.* says: "([^"]+)"/g,
        ),
      ].map(([, words]): [string, string] => [words, file]),
    );

  expect(said.length).toBeGreaterThan(5);
  expect(missing(said)).toEqual([]);
});
