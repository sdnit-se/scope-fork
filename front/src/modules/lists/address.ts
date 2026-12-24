import qs from 'qs';
import { type Kind, type Where } from 'scope';

import { fieldOf } from '@/records/kinds';
import { type Asks, whereOf } from '@/lists/tests';
import { type Tried } from '@/lists/useList';
import { both } from '@/lists/view';

/** What the old program wrote in an address for what is asked of a field. */
const ASKED: Record<string, Asks> = {
  IS: 'is', IS_NOT: 'not', CONTAINS: 'has', DOES_NOT_CONTAIN: 'hasnt', GREATER_THAN_OR_EQUAL: 'from', LESS_THAN_OR_EQUAL: 'to',
  IS_AFTER: 'from', IS_BEFORE: 'before', IS_EMPTY: 'empty', IS_NOT_EMPTY: 'filled', IS_TODAY: 'today', IS_IN_PAST: 'past', IS_IN_FUTURE: 'future',
};

/** A list as an address: what it asks, for a link that leads to exactly these records. */
export const toAddress = (where: Where | undefined, order?: string[]) =>
  new URLSearchParams({ ...(where && { where: JSON.stringify(where) }), ...(order?.length && { order: order.join(',') }) }).toString();

/** The tests and the order that an address has, and what is left of it without them. */
export const fromAddress = (search: URLSearchParams, kind: Kind): { tried: Tried; rest: URLSearchParams } | undefined => {
  const names = [...search.keys()].filter((name) => name === 'where' || name === 'order' || name === 'words' || name === 'trashed' || /^(filter|sort)/.test(name));
  if (names.length === 0) return undefined;
  const rest = new URLSearchParams(search);
  names.forEach((name) => rest.delete(name));
  const said = qs.parse(search.toString()) as { filter?: Record<string, Record<string, unknown>>; sort?: string | Record<string, string> };

  const tests = Object.entries(said.filter ?? {}).flatMap(([name, asked]) => {
    const field = fieldOf(kind, name);
    return Object.entries(asked ?? {}).map(([old, value]) => {
      const asks = ASKED[old] ?? (old as Asks);
      return field && whereOf({ field: name, asks: asks === 'has' && field.choices ? 'is' : asks, value }, field.type);
    });
  });
  const read = () => {
    try {
      return JSON.parse(search.get('where') ?? 'null') as Where | null;
    } catch {
      return null;
    }
  };
  // What lies in the trash is looked for there and not only among those that a view shows.
  const isTrash = search.has('trashed');
  const order =
    search.get('order')?.split(',') ??
    (typeof said.sort === 'string' ? said.sort.split(',') : said.sort && Object.entries(said.sort).map(([name, way]) => (/^desc/i.test(way) ? `-${name}` : name)));

  return {
    rest,
    tried: { where: both(read(), ...tests) ?? (isTrash ? null : undefined), ...(order && { order }), ...(search.get('words') && { words: search.get('words') ?? '' }), ...(isTrash && { trashed: true }) },
  };
};
