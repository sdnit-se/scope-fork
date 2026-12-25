import { useStore } from 'jotai';
import { type Field, type Kind, type Linked, scope, type Where } from 'scope';
import { v4 } from 'uuid';

import { fieldOf, useKind } from '@/records/kinds';
import { comesFrom } from '@/records/page/linked';
import { type Picked } from '@/records/Picker';
import { see, useRows } from '@/records/seen';
import { type Made, making, useSave, useSorry } from '@/records/useSave';
import {
  askedFor,
  called,
  mayEdit,
  nameOf,
  type Row,
} from '@/records/values';

/** So many are read at once. A longer list is looked through where the records themselves are listed. */
const MOST = 500;

/**
 * The records that a field of links lists, and how another one is put among them or taken away. They link to the record
 * themselves, or stand with it in a record between, as people do with a mailing list.
 */
export const useLinked = (kind: Kind, field: Field, row: Row) => {
  const { of: name, by: link, between } = comesFrom(kind, field);
  const of = useKind(name);
  const middle = useKind(between?.kind);
  const by = fieldOf(of, link ?? '');
  const store = useStore();
  const save = useSave();
  const sorry = useSorry();
  const here: Linked = { id: row.id, name: nameOf(kind, row) };

  const pairs = useRows(
    between?.kind ?? '',
    between && middle
      ? {
          fields: [between.there],
          where: { field: between.here, is: row.id },
          order: [between.there],
          limit: MOST,
        }
      : undefined,
  ).rows;
  const others = pairs?.flatMap(
    (pair) => (pair[between?.there ?? ''] as Linked | null)?.id ?? [],
  );
  const where: Where | undefined = between
    ? others && { field: 'id', is: others }
    : { field: link, is: row.id };
  const mayPair = middle?.may.includes('make') && !row.trashed_at;

  const change = (...changes: Parameters<typeof scope.change>[0]) =>
    scope.change(changes).catch((error) => sorry(error, name));
  const pair = (id: string) =>
    making({
      kind: between?.kind ?? '',
      id: v4(),
      values: between && { [between.here]: row.id, [between.there]: id },
    });

  /** Whom a record is linked to now, when that is another one than this. It can have only one, so this would take it away from them. */
  const takenFrom = async ({ id }: Picked): Promise<Linked | undefined> => {
    if (between || !of || !by) return undefined;
    const { answer } = await scope.act('find', {
      kind: name,
      fields: askedFor(of, [by.name]),
      where: { field: 'id', is: id },
    });
    const rows = answer.rows as Row[];
    // So that the server hears what stood there, and refuses when it is no longer so.
    see(store, name, rows);
    const now = rows[0]?.[by.name] as Linked | null | undefined;

    return now && now.id !== row.id ? now : undefined;
  };

  return {
    of,
    takenFrom,
    /** The link of theirs that leads here, if it is they that have it. */
    by,
    here,
    ask:
      of && where && (others === undefined || others.length > 0)
        ? { where, order: [of.label], limit: MOST }
        : undefined,
    isNone: others?.length === 0,
    /** Puts a record among them that is there already. */
    attach: between
      ? mayPair
        ? (one: Picked) => change(pair(one.id))
        : undefined
      : by?.sets && of?.may.includes('change') && !row.trashed_at
        ? (one: Picked) => save(name, one.id, { [by.name]: here })
        : undefined,
    /** Makes one of what somebody typed and puts it among them, all in one call. */
    make:
      mayPair && of?.may.includes('make')
        ? (words: string) => {
            const made: Made = {
              kind: name,
              id: v4(),
              values: called(of, words),
            };
            return change(making(made), pair(made.id));
          }
        : undefined,
    /** Takes one away from them, where that may be. The record itself stays. */
    detach: (one: Row) => {
      if (between) {
        const its = pairs?.find(
          (pair) => (pair[between.there] as Linked | null)?.id === one.id,
        );

        return its && middle?.may.includes('trash')
          ? () => change({ kind: between.kind, id: its.id, trash: true })
          : undefined;
      }

      return by && !by.needed && mayEdit(of, by, one)
        ? () => save(name, one.id, { [by.name]: null })
        : undefined;
    },
  };
};
