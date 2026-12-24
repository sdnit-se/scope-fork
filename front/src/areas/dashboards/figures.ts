import { type Choice, type Field, type Linked, type Total } from 'scope';

import { type Chart, type Order } from '~/areas/dashboards/layout';

/** One line of an answer from `total`. */
export type Group = { key: unknown; then?: unknown; count: number } & Record<
  string,
  unknown
>;

/** One bar, point or slice along the axis. `key` is what a list of exactly these records asks for. */
export type Point = { key: unknown; label: string; values: number[] };

/** What the figures of a point are divided into. */
export type Series = { id: string; label: string; color?: string };

export type Figures = {
  points: Point[];
  series: Series[];
  /** Whether there was more than can be drawn. */
  leftOut: boolean;
};

export const MOST_POINTS = 100;
export const MOST_SERIES = 50;

/** How what is no word of its own is written, and the reader's word for one of the server's. */
export type Words = {
  locale: string;
  none: string;
  yes: string;
  no: string;
  word: (english: string) => string;
};

/** The name in the answer of the figure that a question works out, or nothing when it only counts. */
export const nameOfFigure = ({ sum, figures }: Total) =>
  sum?.[0] ??
  (figures?.[0] === undefined
    ? undefined
    : `${figures[0].works}_${figures[0].field}`);

/** The figure of a group, one for each currency. What is no money has none. */
const amounts = (
  group: Group,
  name: string | undefined,
): Record<string, number> => {
  const value = name === undefined ? group.count : group[name];
  if (typeof value === 'number') return { '': value };
  if (value === null || typeof value !== 'object') return {};

  return value as Record<string, number>;
};

/** A number whole, such as `[["SEK", 1200], ["EUR", 80]]`, the largest first. */
export const wholeOf = (groups: Group[], ask: Total) =>
  Object.entries(
    amounts(groups[0] ?? { key: null, count: 0 }, nameOfFigure(ask)),
  ).sort(([, a], [, b]) => b - a);

const idOf = (key: unknown) =>
  key === null || key === undefined
    ? ''
    : typeof key === 'object'
      ? (key as Linked).id
      : String(key);

const CYCLES = { weekday: 7, month_of_year: 12, quarter_of_year: 4 };
const day = (text: string) => new Date(`${text}T00:00:00Z`);
const written = (date: Date) => date.toISOString().slice(0, 10);

/** The stretch of time that begins on the day, in words. */
const stretch = (key: unknown, per: Total['per'], locale: string) => {
  const say = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
      date,
    );
  if (typeof key === 'number') {
    if (per === 'weekday')
      return say(new Date(Date.UTC(2024, 0, key)), { weekday: 'long' });
    if (per === 'month_of_year')
      return say(new Date(Date.UTC(2024, key - 1)), { month: 'long' });

    return `Q${key}`;
  }
  const from = day(String(key));
  switch (per) {
    case 'week':
      return new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).formatRange(from, new Date(from.getTime() + 6 * 86_400_000));
    case 'month':
      return say(from, { month: 'long', year: 'numeric' });
    case 'quarter':
      return `Q${from.getUTCMonth() / 3 + 1} ${from.getUTCFullYear()}`;
    case 'year':
      return String(from.getUTCFullYear());
    default:
      return say(from, { day: 'numeric', month: 'short', year: 'numeric' });
  }
};

/** How a value that records are grouped by is written. */
export const labelOf = (
  key: unknown,
  field: Field | undefined,
  per: Total['per'],
  { locale, none, yes, no, word }: Words,
): string => {
  if (key === null || key === undefined || key === '') return none;
  if (typeof key === 'object') return (key as Linked).name || none;
  if (typeof key === 'boolean') return key ? yes : no;
  if (per) return stretch(key, per, locale);
  const choice = field?.choices?.find(({ is }) => is === key);

  return choice?.words ? word(choice.words) : String(key);
};

/** Every stretch of time from the first to the last, also those where nothing happened. */
const everyStretch = (keys: string[], per: Total['per']): string[] => {
  const sorted = [...keys].sort();
  const all: string[] = [];
  const [first, last] = [sorted[0], sorted[sorted.length - 1]];
  for (let at = day(first); written(at) <= last && all.length <= MOST_POINTS;) {
    all.push(written(at));
    if (per === 'day') at.setUTCDate(at.getUTCDate() + 1);
    else if (per === 'week') at.setUTCDate(at.getUTCDate() + 7);
    else if (per === 'month') at.setUTCMonth(at.getUTCMonth() + 1);
    else if (per === 'quarter') at.setUTCMonth(at.getUTCMonth() + 3);
    else at.setUTCFullYear(at.getUTCFullYear() + 1);
  }

  return all;
};

/** The values that are shown although no record has them. */
const alsoShown = (
  keys: unknown[],
  field: Field | undefined,
  per: Total['per'],
): unknown[] => {
  const there = new Set(keys.map(idOf));
  const all: unknown[] =
    per === null || per === undefined
      ? (field?.choices ?? []).filter((one) => !one.retired).map(({ is }) => is)
      : per in CYCLES
        ? Array.from(
            { length: CYCLES[per as keyof typeof CYCLES] },
            (_, at) => at + 1,
          )
        : there.size > (there.has('') ? 1 : 0)
          ? everyStretch(
              keys.filter((key) => typeof key === 'string'),
              per,
            )
          : [];

  return all.filter((key) => !there.has(idOf(key)));
};

type Sorted = { key: unknown; label: string; value: number };

const inOrder = (
  order: Order,
  choices: Choice[] | null | undefined,
  locale: string,
) => {
  const { compare } = new Intl.Collator(locale, { numeric: true });
  if (Array.isArray(order)) {
    const place = ({ key }: Sorted) => {
      const at = order.indexOf(idOf(key));

      return at < 0 ? order.length : at;
    };

    return (a: Sorted, b: Sorted) => place(a) - place(b);
  }
  const way = order.startsWith('-') ? -1 : 1;
  const by = order.replace('-', '');
  if (by === 'value')
    return (a: Sorted, b: Sorted) => way * (a.value - b.value);
  const place = (key: unknown) =>
    choices?.findIndex(({ is }) => is === key) ?? -1;

  return (a: Sorted, b: Sorted) => {
    // What has no value stands last either way.
    const [noA, noB] = [idOf(a.key) === '', idOf(b.key) === ''];
    if (noA || noB) return Number(noA) - Number(noB);
    if (by === 'key' && choices) return way * (place(a.key) - place(b.key));
    if (by === 'key' && typeof a.key !== 'object')
      return way * compare(idOf(a.key), idOf(b.key));

    return way * compare(a.label, b.label);
  };
};

/** Makes of an answer what is drawn: every point with a figure for each series, in their order. */
export const figuresOf = (
  groups: Group[],
  chart: Pick<
    Chart,
    'ask' | 'order' | 'then_order' | 'skip_empty' | 'running' | 'looks'
  >,
  field: Field | undefined,
  then: Field | undefined,
  words: Words,
): Figures => {
  const { ask, skip_empty: skips = false, running = false } = chart;
  const name = nameOfFigure(ask);
  const cells = groups.map((group) => ({
    key: group.key ?? null,
    then: group.then ?? null,
    amounts: amounts(group, name),
  }));
  // Two currencies are never added together, so they are drawn beside each other.
  const currencies = [
    ...new Set(cells.flatMap((cell) => Object.keys(cell.amounts))),
  ].sort();

  const points = new Map<string, Sorted & { of: Map<string, number> }>();
  const series = new Map<string, Sorted & { currency: string }>();
  const point = (key: unknown) => {
    const id = idOf(key);
    const there = points.get(id) ?? {
      key,
      label: labelOf(key, field, ask.per, words),
      value: 0,
      of: new Map<string, number>(),
    };
    points.set(id, there);

    return there;
  };

  for (const cell of cells) {
    const here = point(cell.key);
    for (const [currency, amount] of Object.entries(cell.amounts)) {
      const id = JSON.stringify([idOf(cell.then), currency]);
      const one = series.get(id) ?? {
        key: cell.then,
        label: labelOf(cell.then, then, ask.then_per, words),
        currency,
        value: 0,
      };
      series.set(id, { ...one, value: one.value + amount });
      here.of.set(id, (here.of.get(id) ?? 0) + amount);
      here.value += amount;
    }
  }
  if (skips) {
    for (const [id, { value }] of points)
      if (id === '' || value === 0) points.delete(id);
    if (ask.then)
      for (const [id, { key }] of series)
        if (idOf(key) === '') series.delete(id);
  } else {
    alsoShown(
      [...points.values()].map(({ key }) => key),
      field,
      ask.per,
    ).forEach(point);
  }

  const usual = chart.looks === 'pie' ? '-value' : 'key';
  const row = [...points.values()].sort(
    inOrder(chart.order ?? usual, field?.choices, words.locale),
  );
  const parts = [...series.entries()].sort(
    ([, a], [, b]) =>
      inOrder(chart.then_order ?? 'key', then?.choices, words.locale)(a, b) ||
      b.value - a.value,
  );
  const shown = parts.slice(0, MOST_SERIES);
  const sums = new Map<string, number>();

  return {
    points: row.slice(0, MOST_POINTS).map(({ key, label, of }) => ({
      key,
      label,
      values: shown.map(([id]) => {
        const value = of.get(id) ?? 0;
        if (!running) return value;
        sums.set(id, (sums.get(id) ?? 0) + value);

        return sums.get(id) ?? 0;
      }),
    })),
    series: shown.map(([id, one]) => ({
      id,
      label: [
        ...(ask.then ? [one.label] : []),
        ...(currencies.length > 1 && one.currency ? [one.currency] : []),
      ].join(', '),
      color:
        then?.choices?.find(({ is }) => is === one.key)?.color ?? undefined,
    })),
    leftOut: row.length > MOST_POINTS || parts.length > MOST_SERIES,
  };
};
