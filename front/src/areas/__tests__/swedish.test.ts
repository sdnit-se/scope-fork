import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compileMessage } from '@lingui/message-utils/compileMessage';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

import { messages } from '~/locales/generated/sv-SE';

const compiled = (text: string) =>
  JSON.stringify([compileMessage(text)].flat());

// Where the old catalogue has no Swedish, the compiled one holds the English text, which an area may well replace.
const untranslated = readFileSync(
  join(__dirname, '../../locales/sv-SE.po'),
  'utf8',
)
  .split('\n\n')
  .filter((entry) => entry.trimEnd().endsWith('\nmsgstr ""'))
  // The catalogue still has the ids that Lingui made before version 6, which now writes two of the characters otherwise.
  .map((entry) =>
    /js-lingui-id: (\S+)/
      .exec(entry)?.[1]
      .replaceAll('+', '-')
      .replaceAll('/', '_'),
  );

// The words of all areas and the old catalogue become one, so a second Swedish for a text would change other screens too.
it('gives an English text the same Swedish everywhere', () => {
  const known = new Map(
    Object.entries(messages)
      .filter(([id]) => !untranslated.includes(id))
      .map(([id, old]) => [id, JSON.stringify(old)]),
  );
  const others = globSync('*/sv.json', { cwd: join(__dirname, '..') }).flatMap(
    (file) => {
      const words: Record<string, string> = JSON.parse(
        readFileSync(join(__dirname, '..', file), 'utf8'),
      );

      return Object.entries(words).flatMap(([english, swedish]) => {
        const id = generateMessageId(english);
        const here = compiled(swedish);
        const before = known.get(id);

        if (before === undefined) {
          known.set(id, here);
          return [];
        }

        return before === here ? [] : [{ file, english, here, before }];
      });
    },
  );

  expect(others).toEqual([]);
});
