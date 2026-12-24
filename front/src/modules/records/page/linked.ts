import { type Field, type Kind } from 'scope';

import { fieldOf } from '@/records/kinds';

/** Where the records are that a field of links lists: their kind, and the link of theirs that leads here. */
export const comesFrom = (kind: Kind, field: Field) => {
  const [of, by] = (field.reads?.[0] ?? '').split('.');

  return by === undefined
    ? { of: kind.name, by: of }
    : // Notes and tasks stand apart from what they are about, so what is listed is at the other end of `about`.
      { of, by, other: field.reads?.[1]?.split('.')[1] };
};

/** The fields that a card or a table shows when nobody has chosen any. */
export const usualColumns = (kind: Kind, without: string, most: number) =>
  kind.fields
    .filter(
      (field) =>
        !field.common &&
        field.name !== without &&
        field.name !== kind.label &&
        !['secret', 'data', 'prose', 'links'].includes(field.type) &&
        !fieldOf(kind, kind.label)?.reads?.includes(field.name) &&
        !field.name.startsWith('more_') &&
        !field.name.startsWith('origin'),
    )
    .slice(0, most)
    .map(({ name }) => name);
