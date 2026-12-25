import { generateMessageId } from '@lingui/message-utils/generateMessageId';
import { Refused } from 'scope';

import { learn, word } from '~/areas/word';
import others from '~/sv.json';

const files = Object.values(
  import.meta.glob<Record<string, string>>('./*/sv.json', {
    eager: true,
    import: 'default',
  }),
);

files.flatMap(Object.keys).forEach(learn);
// Whatever the server or this program refuses is said so wherever it is shown, and no page has to think of it.
Refused.says = word;

/** The Swedish of the areas and of everything beside them, by the ids that `t` and `word` look for. */
export const words = Object.fromEntries(
  [others, ...files]
    .flatMap((file) => Object.entries<string>(file))
    .map(([english, swedish]) => [generateMessageId(english), swedish]),
);
