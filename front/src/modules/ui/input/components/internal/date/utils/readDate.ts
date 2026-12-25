import { Temporal } from 'temporal-polyfill';

/** What the reading of a day rests on: which day it is, and whether the reader writes Christmas Eve as 12/24. */
export type Reader = {
  today: Temporal.PlainDate;
  isMonthFirst: boolean;
  /** For when something was: the last day that can be meant without its year. */
  latest?: Temporal.PlainDate;
};

/** What somebody typed. `null` is nothing at all, and `undefined` something that is none, or that could be two. */
type Read<T> = T | null | undefined;

const MONTHS =
  'jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec|januari|februari|mars|april|juni|juli|augusti|sept|september|oktober|november|december|january|february|march|may|june|july|august|oct|october';

const NUMBERS: Record<string, number> = {
  ...{ jan: 1, feb: 2, mar: 3, apr: 4, maj: 5, may: 5, jun: 6, jul: 7 },
  ...{ aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dec: 12 },
};

const NAMED: Record<string, number> = {
  ...{ idag: 0, 'i dag': 0, today: 0 },
  ...{ imorgon: 1, 'i morgon': 1, imorron: 1, tomorrow: 1 },
  ...{ övermorgon: 2, 'i övermorgon': 2 },
  ...{ igår: -1, 'i går': -1, yesterday: -1 },
};

const dayOf = (year: number, month: number, day: number) => {
  if (year < 1900 || year > 2100) return undefined;
  try {
    return Temporal.PlainDate.from({ year, month, day }, { overflow: 'reject' });
  } catch {
    return undefined;
  }
};

/**
 * The day that somebody means who leaves out its year. What is more than two months gone is to come, such as the end of June for a deal that
 * they write in December.
 */
const withoutYear = (
  { today, latest }: Reader,
  month: number,
  day: number,
) => {
  const days = [-1, 0, 1].flatMap(
    (years) => dayOf(today.year + years, month, day) ?? [],
  );
  const { compare } = Temporal.PlainDate;

  return latest === undefined
    ? days.find((one) => compare(one, today.subtract({ months: 2 })) >= 0)
    : days.findLast((one) => compare(one, latest) <= 0);
};

const yearOf = (digits: string) =>
  digits.length === 2 ? 2000 + Number(digits) : Number(digits);

/** A day in the ways that people here write one: 2026-12-24, 261224, 24/12, 24.12.2026, 24 dec or imorgon. */
export const dayFrom = (
  typed: string,
  reader: Reader,
): Read<Temporal.PlainDate> => {
  const { today, isMonthFirst } = reader;
  const text = typed.trim().toLowerCase().replace(/\s+/g, ' ');
  if (text === '') return null;
  if (text in NAMED) return today.add({ days: NAMED[text] });

  // The year first, as in 2026-12-24, 20261224 and 261224.
  const whole =
    /^(\d{4})[-/. ](\d{1,2})[-/. ](\d{1,2})$/.exec(text) ??
    /^(\d{4}|\d{2})(\d\d)(\d\d)$/.exec(text);
  if (whole)
    return dayOf(yearOf(whole[1]), Number(whole[2]), Number(whole[3]));

  const said = new RegExp(
    `^(?:(\\d{1,2})(?::?e|:a)? ?(${MONTHS})|(${MONTHS})\\.? (\\d{1,2}))\\.?(?:,? (\\d{4}))?$`,
  ).exec(text);
  if (said) {
    const month = NUMBERS[(said[2] ?? said[3]).slice(0, 3)];
    const day = Number(said[1] ?? said[4]);

    return said[5] === undefined
      ? withoutYear(reader, month, day)
      : dayOf(Number(said[5]), month, day);
  }

  const parts =
    /^(\d{1,2})([-/. ])(\d{1,2})(?:\2(\d{4}|\d{2})|[-/. ](\d{4}))?\.?$/.exec(text);
  if (!parts) return undefined;
  const [, first, mark, second, ...years] = parts;
  const year = years.find(Boolean);
  // 26-12-24 is the year first to a Swede, and to others the day. 12-24 is neither.
  if (mark === '-' && year?.length !== 4) return undefined;
  const [day, month] = (
    isMonthFirst && mark !== '.' ? [second, first] : [first, second]
  ).map(Number);

  return year === undefined
    ? withoutYear(reader, month, day)
    : dayOf(yearOf(year), month, day);
};

/** A time of day: 8:30, 8.30, 0830, kl 9 or 8:30 PM. */
export const timeFrom = (typed: string): Read<Temporal.PlainTime> => {
  const text = typed.trim().toLowerCase().replace(/^kl\.? ?/, '');
  if (text === '') return typed.trim() === '' ? null : undefined;
  const parts =
    /^(\d{1,2})(?:[:.](\d\d)(?:[:.]\d\d)?)? ?(am|pm)?$/.exec(text) ??
    /^(\d{1,2})(\d\d)$/.exec(text);
  if (!parts) return undefined;
  const [, hour, minute = '0', half] = parts;
  if (half !== undefined && (Number(hour) < 1 || Number(hour) > 12))
    return undefined;
  try {
    return Temporal.PlainTime.from(
      {
        hour:
          half === undefined
            ? Number(hour)
            : (Number(hour) % 12) + (half === 'pm' ? 12 : 0),
        minute: Number(minute),
      },
      { overflow: 'reject' },
    );
  } catch {
    return undefined;
  }
};

/** A day with a time of it. The one that is not written stays as it is in `now`. */
export const momentFrom = (
  typed: string,
  now: Temporal.PlainDateTime,
  reader: Reader,
): Read<Temporal.PlainDateTime> => {
  const text = typed.trim().replace(/\s+/g, ' ');
  if (text === '') return null;

  const last = /\b\d{4}$/.exec(text)?.[0];
  // 24 dec 2026 is a day with its year, and not one at 20:26, but 24 dec 1930 is one at half past seven in the evening.
  const isTimed =
    last !== undefined &&
    timeFrom(last) !== undefined &&
    Math.abs(Number(last) - now.year) > 3;
  const day = isTimed ? undefined : dayFrom(text, reader);
  if (day && (last !== undefined || /^\d{4}/.test(text)))
    return day.toPlainDateTime(now.toPlainTime());

  const readings = [
    day?.toPlainDateTime(now.toPlainTime()),
    // A single 9 is as much a day as an hour.
    /^\d{1,2}$/.test(text) ? undefined : timeAt(now.toPlainDate(), text),
    ...[...text.matchAll(/,? |(?<=\d)[Tt](?=\d)/g)].map(({ index, 0: gap }) => {
      const on = dayFrom(text.slice(0, index), reader);

      return on && timeAt(on, text.slice(index + gap.length));
    }),
  ].filter((one) => one !== undefined && one !== null);

  return new Set(readings.map(String)).size === 1 ? readings[0] : undefined;
};

const timeAt = (day: Temporal.PlainDate, typed: string) => {
  const time = timeFrom(typed);

  return time ? day.toPlainDateTime(time) : undefined;
};
