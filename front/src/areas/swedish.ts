import { type Messages } from '@lingui/core';
import { compileMessage } from '@lingui/message-utils/compileMessage';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

import { learn, wordId } from '~/areas/word';

const files = import.meta.glob<Record<string, string>>('./*/sv.json', {
  eager: true,
  import: 'default',
});

for (const words of Object.values(files)) {
  Object.keys(words).forEach(learn);
}

/** What the old catalogue says for a text. Where it has no Swedish it holds the English text, and then it says nothing. */
export const saidBefore = (old: Messages, english: string) => {
  const said = JSON.stringify(old[generateMessageId(english)]);

  return said === JSON.stringify([compileMessage(english)].flat())
    ? undefined
    : said;
};

/**
 * The Swedish words of all areas, by the ids that `word` and `t` look for. A text in `t` that the old catalogue has already
 * keeps the Swedish it has there, since the old screens show it too.
 */
export const swedish = (old: Messages) =>
  Object.fromEntries(
    Object.values(files)
      .flatMap((words) => Object.entries(words))
      .flatMap(([english, swedish]) => [
        [wordId(english), swedish],
        ...(saidBefore(old, english) === undefined
          ? [[generateMessageId(english), swedish]]
          : []),
      ]),
  );
