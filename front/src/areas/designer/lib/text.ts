import table from '../words.json' with { type: 'json' };

/** These screens speak Swedish, and the hours are those of the company. */
export const LOCALE = 'sv-SE';

export const ZONE = 'Europe/Stockholm';

type Table = typeof table;

export type Key = keyof Table;

type Plural = { one: string; other: string };

type Named<Text> = Text extends `${string}{${infer Slot}}${infer Rest}` ? Slot | Named<Rest> : never;

type Slot<K extends Key> = Named<K> | (Table[K] extends Plural ? 'count' : never);

type Values<K extends Key> = { [Name in Slot<K>]: Name extends 'count' ? number : string | number };

type Rest<K extends Key> = K extends Key ? ([Slot<K>] extends [never] ? [] : [values: Values<K>]) : never;

export const has = (key: string): key is Key => Object.hasOwn(table, key);

const plural = new Intl.PluralRules(LOCALE);

const number = new Intl.NumberFormat(LOCALE);

export function t<K extends Key>(key: K, ...values: Rest<K>): string;
export function t(key: Key, values: Partial<Record<string, string | number>> = {}): string {
  const entry: string | Plural = table[key];
  const text = entry instanceof Object ? entry[plural.select(Number(values.count)) === 'one' ? 'one' : 'other'] : entry;

  return text.replace(/\{(\w+)\}/g, (_, slot: string) => (slot === 'count' ? number.format(Number(values.count)) : String(values[slot])));
}
