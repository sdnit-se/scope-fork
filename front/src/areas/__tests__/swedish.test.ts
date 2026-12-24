import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compileMessage } from '@lingui/message-utils/compileMessage';

import { saidBefore } from '~/areas/swedish';
import { messages } from '~/locales/generated/sv-SE';

const here = join(__dirname, '..');
const words = globSync('*/sv.json', { cwd: here }).flatMap((file) =>
  Object.entries<string>(
    JSON.parse(readFileSync(join(here, file), 'utf8')),
  ).map(([english, swedish]) => ({ file, english, swedish })),
);

it('has one Swedish for what two areas say, since both are asked for by the English text', () => {
  const known = new Map<string, string>();
  const others = words.filter(({ english, swedish }) => {
    const before = known.get(english) ?? swedish;
    known.set(english, before);
    return before !== swedish;
  });

  expect(others).toEqual([]);
});

// `t` would give the Swedish that the old screens have. Say it in other English words, or with a `context`.
it('does not count on a Swedish of its own for a text in `t` that the old catalogue has', () => {
  const others = words
    .map((word) => ({ ...word, before: saidBefore(messages, word.english) }))
    .filter(
      ({ english, swedish, before }) =>
        before !== undefined &&
        before !== JSON.stringify([compileMessage(swedish)].flat()),
    )
    .filter(({ file, english }) => {
      const text = english.replace(/\{(\w+)\}/g, '${$1}');

      return globSync(join(here, file, '../**/*.{ts,tsx}')).some((source) => {
        const code = readFileSync(source, 'utf8');
        return code.includes(`t\`${text}\``) || code.includes(`>${text}<`);
      });
    });

  expect(others).toEqual([]);
});
