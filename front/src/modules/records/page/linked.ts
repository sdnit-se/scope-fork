import { type Field, type Kind } from 'scope';

import { fieldOf } from '@/records/kinds';

type From = {
  of: string;
  /** The link of theirs that leads here. */
  by?: string;
  /** The record that stands between, with its link to this one and its link to the other. */
  between?: { kind: string; here: string; there: string };
};

/** Where the records are that a field of links lists: their kind, and how they are linked to this one. */
export const comesFrom = (kind: Kind, field: Field): From => {
  const [here = '', there] = field.reads ?? [];
  const [of, by] = here.split('.');
  if (by === undefined) return { of: kind.name, by: of };

  return there !== undefined && field.links
    ? {
        of: field.links,
        between: { kind: of, here: by, there: there.split('.')[1] },
      }
    : { of, by };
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
