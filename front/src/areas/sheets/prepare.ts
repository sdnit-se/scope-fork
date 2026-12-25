import { type Change, type Field, type Kind, Refused, scope } from 'scope';

import { isCalled } from '@/records/numbers';
import { lookOf } from '@/records/values';
import {
  idOf,
  isCurrencies,
  type Meant,
  namesIt,
  type Place,
  read,
} from '~/areas/sheets/read';

/** What stands in a file: its headings, and every row under them. */
export type Sheet = { headings: string[]; rows: string[][] };

/** One row on its way in. `wrong` has the columns that cannot be read, or why the whole row cannot be brought. */
export type Line = {
  nr: number;
  id: string;
  /** What the row says, by the place it goes to. */
  says: Map<string, unknown>;
  wrong: Set<number>;
  why?: string;
  /** The record that it is already, and whether that is in the trash. */
  is?: { id: string; trashed: boolean; row: Record<string, unknown> };
};

export type Sentences = {
  twice: string;
  needed: (field: string) => string;
  several: string;
  nothing: string;
  nobody: (field: string, value: string) => string;
};

/** The currency of an amount that names none. */
export const usualIn = (field: Field) => lookOf(field).currency ?? 'SEK';

/** The amounts whose currency no column gives. */
export const withoutCurrency = (places: (Place | undefined)[]) =>
  places.filter(
    (place) =>
      place?.part === 'amount' &&
      !places.some(
        (one) => one?.part === 'currency' && one.field === place.field,
      ),
  );

/** The columns that say a currency and are left out, or go with one amount, while there are others that lack one. */
export const currenciesBeside = (
  { headings, rows }: Sheet,
  places: (Place | undefined)[],
) =>
  withoutCurrency(places).length === 0
    ? []
    : places.flatMap((place, column) =>
        place?.part === 'currency' ||
        (!place &&
          isCurrencies(
            headings[column] ?? '',
            rows.map((row) => row[column] ?? ''),
          ))
          ? [column]
          : [],
      );

/** Reads every row by where its columns go. */
export const readRows = (
  { headings, rows }: Sheet,
  places: (Place | undefined)[],
  choices: Record<number, Record<string, string | null>>,
  meant: Omit<Meant, 'choices'>,
): Line[] => {
  const currencies = currenciesBeside({ headings, rows }, places);
  const lacking = withoutCurrency(places);

  return rows.map((cells, nr) => {
    const says = new Map<string, unknown>();
    const wrong = new Set<number>();
    const named = new Map<number, string[]>();
    places.forEach((place, column) => {
      if (!place) return;
      const it = read(cells[column] ?? '', place, {
        ...meant,
        choices: choices[column],
      });
      if (it.wrong) wrong.add(column);
      else if (it.value !== undefined) says.set(idOf(place), it.value);
      // What stands beside it in a column that does not go with it is not passed over, or 10 000 EUR would be as many kronor.
      const beside = lacking.includes(place)
        ? currencies.flatMap((at) => cells[at]?.trim().toUpperCase() || [])
        : [];
      const words = [...(it.named ?? []), ...beside];
      if (it.value !== undefined && words.length > 0) named.set(column, words);
    });
    // An amount that names its currency is in that, also where the record has another. It is not read as if it were in the one that the row says.
    for (const [column, all] of named) {
      const { field } = places[column] as Place;
      const at = `${field.name}.currency`;
      const own = says.get(at);
      const currency = String(own ?? usualIn(field));
      if (!all.every((one) => one === currency || isCalled(one, currency)))
        wrong.add(column);
      // Kronor may be Norwegian where the record is, which is not known here.
      else if (own === undefined)
        says.set(at, all.includes(currency) ? currency : all[0]);
    }

    return { nr, id: crypto.randomUUID(), says, wrong };
  });
};

const parts = <T>(all: T[], size: number) =>
  Array.from({ length: Math.ceil(all.length / size) }, (_, at) =>
    all.slice(at * size, (at + 1) * size),
  );

const low = (value: unknown) => String(value).toLowerCase();

type Found = {
  row: Record<string, unknown> & { id: string };
  trashed: boolean;
  /** It has the value among several, such as a further address, and may not be the only one that does. */
  among?: { others: boolean };
};

/** What has been looked up already, so that a corrected cell does not have the whole file looked up again. */
export type Known = Map<string, Map<string, Found | undefined>>;

/** The records of a kind that have one of these values in a field, or among several there, those in the trash too, by the value in small letters. */
const thoseWith = async (
  known: Known,
  kind: string,
  field: string,
  values: unknown[],
  fields: string[],
) => {
  const place = [kind, field, ...fields].join(' ');
  const found = known.get(place) ?? new Map<string, Found | undefined>();
  known.set(place, found);
  const missing = [...new Set(values)].filter((one) => !found.has(low(one)));
  for (const some of parts(missing, 500)) {
    const asked = new Set(some.map(low));
    for (const trashed of [true, false]) {
      const { answer } = await scope.act('find', {
        kind,
        fields: [...new Set([field, ...fields])],
        where: { field, is: some },
        trashed,
        limit: 2000,
      });
      for (const row of answer.rows as Found['row'][]) {
        const value = row[field] ?? row.id;
        if (!Array.isArray(value)) found.set(low(value), { row, trashed });
        else
          // Who else has the others that stand there is not known from this answer.
          for (const one of value.map(low).filter((one) => asked.has(one))) {
            const was = found.get(one);
            const others = was?.trashed === trashed && was.row.id !== row.id;
            found.set(one, { row, trashed, among: { others } });
          }
      }
    }
  }
  // Not before all is answered, or it would be new to whoever asks again after the line was gone.
  for (const one of missing)
    if (!found.has(low(one))) found.set(low(one), undefined);

  return found;
};

/** Those that a value names: by the field that no two share, and else by the one where they have more of the same. The trash comes last. */
const thoseNamed = async (
  known: Known,
  kind: string,
  field: Field | undefined,
  values: unknown[],
  fields: string[],
) => {
  const own = await thoseWith(known, kind, field?.name ?? 'id', values, fields);
  const { more } = field ? lookOf(field) : {};
  const isThere = (one: Found | undefined) => one && !one.trashed;
  const rest = values.filter((value) => !isThere(own.get(low(value))));
  if (!more || rest.length === 0) return own;
  const others = await thoseWith(known, kind, more, rest, fields);

  return new Map(
    values.map((value) => {
      const all = [own.get(low(value)), others.get(low(value))];

      return [low(value), all.find(isThere) ?? all.find(Boolean)];
    }),
  );
};

/**
 * Finds out which record each row is already and which records it links to. A row that fits two records, or that is in the file
 * twice, says so, and so does one that would set nothing, such as a subheading in a column that is left out.
 */
export const matched = async (
  kind: Kind,
  places: (Place | undefined)[],
  lines: Line[],
  /** The rows that somebody has left out, by their `nr`. */
  left: Set<number>,
  say: Sentences,
  word: (english: string) => string,
  known: Known,
): Promise<Line[]> => {
  const used = places.filter((place) => place !== undefined);
  const fields = namesIt(kind).filter(({ name }) =>
    used.some((place) => idOf(place) === name),
  );
  const names = fields.map(({ name }) => name);
  // What a row adds to has to be known, and the currency that an amount is in. Who it is, is shown.
  const beside = used
    .filter(({ field, by }) => !by && field.type !== 'id')
    .map(({ field }) => field.name)
    .concat(kind.label);

  const there = new Map(
    await Promise.all(
      fields.map(
        async (field) =>
          [
            field.name,
            await thoseNamed(
              known,
              kind.name,
              field,
              lines.flatMap(({ says }) => says.get(field.name) ?? []),
              beside,
            ),
          ] as const,
      ),
    ),
  );
  const linked = new Map(
    await Promise.all(
      used
        .filter(({ by }) => by)
        .map(async (place) => {
          const { field, by } = place;

          return [
            idOf(place),
            await thoseNamed(
              known,
              field.links ?? '',
              by,
              lines.flatMap(({ says }) => says.get(idOf(place)) ?? []),
              [],
            ),
          ] as const;
        }),
    ),
  );

  const seen = new Set<string>();
  const needed = kind.fields.filter(
    (field) =>
      field.needed &&
      field.sets &&
      !field.choices?.some(({ usual, retired }) => usual && !retired),
  );

  return lines.map((line) => {
    const next: Line = { ...line, is: undefined, why: undefined };
    const says = new Map(line.says);
    const marks: string[] = [];
    const further: string[] = [];
    let isSure = false;
    for (const name of names) {
      const value = line.says.get(name);
      if (value === undefined) continue;
      marks.push(`${name} ${low(value)}`);
      const one = there.get(name)?.get(low(value));
      if (!one) continue;
      if (one.among?.others || (next.is && next.is.id !== one.row.id))
        next.why = say.several;
      next.is = { id: one.row.id, trashed: one.trashed, row: one.row };
      if (one.among) further.push(name);
      else isSure = true;
    }
    // What alone it was found by it has already, and goes on having another as its first.
    if (!isSure) for (const name of further) says.delete(name);
    if (next.is && !next.why) marks.push(next.is.id);
    if (!next.why && marks.some((mark) => seen.has(mark))) next.why = say.twice;
    if (!left.has(line.nr)) for (const mark of marks) seen.add(mark);
    for (const place of used) {
      const value = line.says.get(idOf(place));
      if (!place.by || value === undefined) continue;
      const one = linked.get(idOf(place))?.get(low(value));
      if (!one) next.why = say.nobody(word(place.field.words), String(value));
      else if (one.among?.others) next.why = say.several;
    }
    if (!next.is)
      for (const field of needed)
        if (!line.says.has(field.name))
          next.why = say.needed(word(field.words));
    const set = changeOf(kind, places, line, false)?.set ?? {};
    if (!next.is && line.wrong.size === 0 && Object.keys(set).length === 0)
      next.why = say.nothing;
    // A link is kept as the record that it leads to.
    next.says = new Map(
      [...says].map(([place, value]) => [
        place,
        linked.get(place)?.get(low(value))?.row.id ?? value,
      ]),
    );

    return next;
  });
};

/** The change that a row is, or nothing when it says nothing new. */
export const changeOf = (
  kind: Kind,
  places: (Place | undefined)[],
  { id, says, is }: Line,
  back: boolean,
): Change | undefined => {
  const set: Record<string, unknown> = {};
  for (const place of places) {
    if (!place) continue;
    const { field, part } = place;
    const value = says.get(idOf(place));
    if (value === undefined || field.type === 'id') continue;
    const before = is?.row[field.name];
    if (field.type === 'money') {
      const was = before as { amount: number; currency: string } | null;
      // A currency alone does not make another amount of the one that is there.
      const amount = says.get(`${field.name}.amount`);
      if (amount === undefined) continue;
      const usual = usualIn(field);
      const had = was?.currency ?? usual;
      const said = String(says.get(`${field.name}.currency`) ?? had);
      const currency = [had, usual].find((one) => isCalled(said, one)) ?? said;
      set[field.name] = { amount, currency };
    } else if (
      // Further addresses are added to those that are there. Choices from a list are what the file says.
      Array.isArray(value) &&
      Array.isArray(before) &&
      !field.choices
    ) {
      set[field.name] = [...new Set([...(before as string[]), ...value])];
    } else if (part === undefined) set[field.name] = value;
  }
  if (!is) return { kind: kind.name, id, make: true, set };

  return Object.keys(set).length === 0 && !(is.trashed && back)
    ? undefined
    : {
        kind: kind.name,
        id: is.id,
        set: Object.keys(set).length === 0 ? undefined : set,
        ...(is.trashed && back && { trash: false }),
      };
};

/** A call that saved some of the rows, and how many. */
export type Part = { call: string; rows: number };

export type Kept = {
  saved: number;
  refused: { nr: number; why: string }[];
  parts: Part[];
};

const pause = (waited: number) =>
  new Promise((next) => setTimeout(next, 1000 * (waited + 1)));

/** As many rows as go in one call. */
const TOGETHER = 500;

/**
 * Saves the rows, some hundreds at a time, all as parts of one thing. A row that the server refuses is left out and told of, and the
 * others go on.
 */
export const save = async (
  changes: { nr: number; change: Change }[],
  whole: string,
  /** Called after every part. When it says `false` nothing more is sent. */
  onKept: (kept: Kept) => boolean,
): Promise<Kept> => {
  const kept: Kept = { saved: 0, refused: [], parts: [] };
  for (const some of parts(changes, TOGETHER)) {
    let left = some;
    let waited = 0;
    // The same until something else is sent, or rows that were saved while their answer was lost would be told of as refused.
    let id = crypto.randomUUID();
    while (left.length > 0) {
      try {
        await scope.change(
          left.map(({ change }) => change),
          { id, part_of: whole, through: 'import' },
        );
        kept.saved += left.length;
        kept.parts.push({ call: id, rows: left.length });
        left = [];
      } catch (error) {
        if (!(error instanceof Refused)) throw error;
        const { code, record } = error.refusal;
        if (code === 'busy' && waited < 5) {
          await pause(waited++);
          continue;
        }
        const at = left.findIndex(({ change }) => change.id === record);
        // Which one it was is not known when somebody else's record is named, so then they go one by one.
        if (at < 0 && left.length > 1) {
          const half = Math.ceil(left.length / 2);
          const under: Kept[] = [];
          for (const one of [left.slice(0, half), left.slice(half)])
            under.push(await save(one, whole, () => true));
          kept.saved += under[0].saved + under[1].saved;
          kept.refused.push(...under[0].refused, ...under[1].refused);
          kept.parts.push(...under[0].parts, ...under[1].parts);
          left = [];
          continue;
        }
        const { nr } = left[Math.max(at, 0)];
        kept.refused.push({ nr, why: error.message });
        left = left.filter((one) => one.nr !== nr);
        id = crypto.randomUUID();
      }
    }
    if (!onKept({ ...kept })) break;
  }

  return kept;
};

/**
 * Takes back what an import has saved, the last part first, since all of a large one is too much for one call. It gives the parts that
 * stay, such as one in which somebody has changed a record since, and why.
 */
export const takeBack = async (
  parts: Part[],
  onBack: (left: Part[]) => void,
): Promise<{ left: Part[]; why?: string }> => {
  let left = parts;
  let why: string | undefined;
  for (const part of parts.toReversed()) {
    for (let waited = 0; ; waited++) {
      try {
        await scope.act('undo', { call: part.call });
        left = left.filter((one) => one !== part);
        onBack(left);
        break;
      } catch (error) {
        if (!(error instanceof Refused)) throw error;
        if (error.refusal.code === 'busy' && waited < 5) {
          await pause(waited);
          continue;
        }
        why = error.message;
        break;
      }
    }
  }

  return { left, why };
};
