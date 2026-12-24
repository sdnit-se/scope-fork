import { type Field, type Find, scope } from 'scope';

import { download } from '~/areas/sheets/download';
import { written } from '~/areas/sheets/written';

/** What a list shows: the kind, the columns in their order, and the question behind it. */
export type Shown = {
  kind: string;
  fields: Field[];
  ask: Pick<Find, 'where' | 'order' | 'trashed'>;
};

type Row = Record<string, unknown> & { id: string };

const TOGETHER = 2000;

/** All rows of a list with what the reader may see, some thousand at a time, each page after the last row of the one before. */
export async function* pagesOf(
  { kind, fields, ask }: Shown,
  signal?: AbortSignal,
): AsyncGenerator<Row[]> {
  const names = [...new Set(fields.map(({ name }) => name))];
  let after: string | undefined;
  do {
    signal?.throwIfAborted();
    const { answer } = await scope.act('find', {
      ...ask,
      kind,
      fields: names,
      limit: TOGETHER,
      after,
    });
    const rows = answer.rows as Row[];
    if (rows.length > 0) yield rows;
    after = rows.length === TOGETHER ? rows[TOGETHER - 1].id : undefined;
  } while (after);
}

/** Gives the reader a list as a file, and says how many rows it has. One with nothing in it gives no file. */
export const exported = async (
  list: Shown,
  words: Parameters<typeof written>[2],
): Promise<number> => {
  const parts: string[] = [];
  for await (const rows of pagesOf(list)) {
    const [heading, ...lines] = written(list.fields, rows, words);
    parts.push(...(parts.length === 0 ? [heading, ...lines] : lines));
  }
  if (parts.length > 0) download(`${list.kind}.csv`, parts);

  return Math.max(0, parts.length - 1);
};
