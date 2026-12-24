import { generateMessageId } from '@lingui/message-utils/generateMessageId';

import { learn } from '~/areas/word';
import others from '~/sv.json';

const files = Object.values(
  import.meta.glob<Record<string, string>>('./*/sv.json', {
    eager: true,
    import: 'default',
  }),
);

files.flatMap(Object.keys).forEach(learn);

/** The Swedish of the areas and of everything beside them, by the ids that `t` and `word` look for. */
export const words = Object.fromEntries(
  [others, ...files]
    .flatMap((file) => Object.entries<string>(file))
    .map(([english, swedish]) => [generateMessageId(english), swedish]),
);
