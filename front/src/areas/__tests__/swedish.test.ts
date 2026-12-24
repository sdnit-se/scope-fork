import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compileMessage } from '@lingui/message-utils/compileMessage';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

import { messages } from '~/locales/generated/sv-SE';

const compiled = (text: string) =>
  JSON.stringify([compileMessage(text)].flat());

// The words of all areas and the old catalogue become one, so a second Swedish for a text would change other screens too.
it('gives an English text the same Swedish everywhere', () => {
  const known = new Map(
    Object.entries(messages).map(([id, old]) => [id, JSON.stringify(old)]),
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

        // The old catalogue holds the English text where it has no Swedish.
        if (before === undefined || before === compiled(english)) {
          known.set(id, here);
          return [];
        }

        return before === here ? [] : [{ file, english, here, before }];
      });
    },
  );

  expect(others).toEqual([]);
});
