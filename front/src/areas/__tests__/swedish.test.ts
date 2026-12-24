import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { compileMessage } from '@lingui/message-utils/compileMessage';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

import { messages } from '~/locales/generated/sv-SE';

// The words of all areas and the old catalogue become one, so a second Swedish for a text would change other screens too.
it('gives an English text the same Swedish everywhere', () => {
  const known: Record<string, unknown> = { ...messages };
  const others = globSync('*/sv.json', { cwd: join(__dirname, '..') }).flatMap(
    (file) => {
      const words: Record<string, string> = JSON.parse(
        readFileSync(join(__dirname, '..', file), 'utf8'),
      );

      return Object.entries(words).flatMap(([english, swedish]) => {
        const id = generateMessageId(english);
        const here = [compileMessage(swedish)].flat();
        const before = (known[id] ??= here);

        return JSON.stringify(before) === JSON.stringify(here)
          ? []
          : [{ file, english, here, before }];
      });
    },
  );

  expect(others).toEqual([]);
});
