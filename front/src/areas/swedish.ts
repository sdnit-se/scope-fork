import { generateMessageId } from '@lingui/message-utils/generateMessageId';

const files = import.meta.glob<Record<string, string>>('./*/sv.json', {
  eager: true,
  import: 'default',
});

/** The Swedish words of all areas, by the ids that `t` and `word` look for. */
export const swedish = Object.fromEntries(
  Object.values(files)
    .flatMap((words) => Object.entries(words))
    .map(([english, swedish]) => [generateMessageId(english), swedish]),
);
