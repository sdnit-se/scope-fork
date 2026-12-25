import { type Id, scope, type Where } from 'scope';

import { type Target } from '@/lists/many/target';

/** So many are done in one call. Others wait for their turn to save while one is, and the server ends one that takes long. */
export const TOGETHER = 500;

const read = async ({ kind, where, trashed }: Target): Promise<Id[]> => {
  const all: Id[] = [];
  for (;;) {
    const { answer } = await scope.act('find', { kind, fields: [], where, trashed, limit: 2000, after: all.at(-1) });
    const rows = answer.rows as { id: Id }[];
    all.push(...rows.map(({ id }) => id));
    if (rows.length < 2000) return all;
  }
};

/** The records that a button is about as calls take them, each with so many that nobody has to wait. Of those in one call all is done or nothing. */
export const partsOf = async (target: Target): Promise<Where[]> => {
  const all = target.ids ?? (await read(target));

  return Array.from({ length: Math.ceil(all.length / TOGETHER) }, (_, n) => ({ field: 'id', is: all.slice(n * TOGETHER, (n + 1) * TOGETHER) }));
};
