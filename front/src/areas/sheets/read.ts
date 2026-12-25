import {
  type CountryCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';
import { type Choice, type Field, type Kind } from 'scope';
import { Temporal } from 'temporal-polyfill';

import { isCalled, partsOfAmount, times } from '@/records/numbers';
import { lookOf } from '@/records/values';
import {
  dayFrom,
  timeFrom,
} from '@/ui/input/components/internal/date/utils/readDate';

/** Where a column of a file goes: a field, or for money its amount or its currency, and for a link a field that says which record it is. */
export type Place = { field: Field; part?: 'amount' | 'currency'; by?: Field };

export const idOf = ({ field, part, by }: Place) =>
  [field.name, part, by?.name].filter(Boolean).join('.');

/** Fields that say which record it is: its id, and whatever no two may share. */
export const namesIt = (kind: Kind | undefined) =>
  (kind?.fields ?? []).filter(({ name, one }) => name === 'id' || one);

/** Every place that somebody can fill from a file. */
export const placesIn = (kind: Kind, kinds: Kind[]): Place[] =>
  kind.fields.flatMap((field): Place[] => {
    if (field.name === 'id') return [{ field }];
    if (!field.sets || field.common) return [];
    if (field.type === 'money')
      return [
        { field, part: 'amount' },
        { field, part: 'currency' },
      ];
    if (field.type === 'link')
      return namesIt(kinds.find(({ name }) => name === field.links)).map(
        (by) => ({ field, by }),
      );
    if (
      field.type === 'any' ||
      field.type === 'data' ||
      field.type === 'secret'
    )
      return [];

    return [{ field }];
  });

const YES = new Set(['yes', 'ja', 'true', 'sant', '1', 'x', 'y', 'j']);
const NO = new Set(['no', 'nej', 'false', 'falskt', '0', 'n']);

/** Every number that somebody can mean by this: whoever has a decimal comma, and whoever has a decimal point. */
const WAYS = [
  { way: /^-?([1-9]\d{0,2}(\.\d{3})+|\d+)(,\d+)?$/, thousands: '.' },
  { way: /^-?([1-9]\d{0,2}(,\d{3})+|\d+)(\.\d+)?$/, thousands: ',' },
];

/** `1 234,50` and `1,234.50` are the same number. `1,234` and `150.000` are two, a thousand times apart, and so none. */
const digitsIn = (text: string): number | undefined => {
  const bare = text.replace(/[\s'’]/g, '').replace('−', '-');
  const [one, ...others] = WAYS.filter(({ way }) => way.test(bare)).map(
    ({ thousands }) => Number(bare.replaceAll(thousands, '').replace(',', '.')),
  );

  return others.every((other) => other === one) ? one : undefined;
};

/** An amount with the words beside it, such as `850 tkr` or `950 000:-`, and the currency that they name. */
const amountIn = (text: string) => {
  const parts = partsOfAmount(text.replace(/^\+/, ''));
  if (!parts) return undefined;
  const number = digitsIn(parts.digits);

  return number === undefined
    ? undefined
    : { value: times(number, parts.times), named: parts.named };
};

export const numberIn = (text: string): number | undefined => {
  const { value, named } = amountIn(text) ?? {};

  return named?.every((one) => isCalled(one, 'SEK')) ? value : undefined;
};

/**
 * `2027-01-31`, `31/1 2027`, `31 jan 2027` or `20270131`, as the box for a day reads them, with the day before the month. The year has all of
 * its digits, since `261224` is in 2026 to some and in 2024 to others.
 */
export const dayIn = (text: string): string | undefined =>
  /\b\d{4}\b|^\d{8}$/.test(text)
    ? dayFrom(text, {
        today: Temporal.Now.plainDateISO(),
        isMonthFirst: false,
      })?.toString()
    : undefined;

/** A share is `12 %`, or 0.12 as a file from Scope has it. A 12 alone could be either. */
const shareIn = (text: string) => {
  const number = numberIn(text.replace(/\s*%$/, ''));
  if (number === undefined) return undefined;
  if (text.endsWith('%')) return Number((number / 100).toPrecision(15));

  return Math.abs(number) <= 1 ? number : undefined;
};

/** A day with a time of it, where the reader is, or as a file from Scope has it. Without a time it is when the day begins. */
export const momentIn = (text: string): string | undefined => {
  if (/^\d{4}-\d\d-\d\dT.*(Z|[-+]\d\d:?\d\d)$/.test(text)) {
    const at = new Date(text);

    return Number.isNaN(at.getTime()) ? undefined : at.toISOString();
  }
  const [, first = '', then = ''] =
    /^(.+?)[ T]+((?:kl\.? ?)?\d[\d.:]*(?: ?[ap]m)?)$/i.exec(text) ?? [];
  const time = dayIn(first) && timeFrom(then);
  const [day, at] = time ? [dayIn(first), time] : [dayIn(text), '00:00'];
  if (!day) return undefined;

  return new Date(`${day}T${at.toString()}`).toISOString();
};

/** The day on which a time is, where the reader is. */
const dayOf = (moment: string | undefined) =>
  moment &&
  Temporal.Instant.from(moment)
    .toZonedDateTimeISO(Temporal.Now.timeZoneId())
    .toPlainDate()
    .toString();

const isId = (text: string) =>
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(text);

export const plain = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const CURRENCIES = ['SEK', 'EUR', 'USD', 'NOK', 'DKK', 'GBP'];

/** Whether a column says which currency the amounts beside it are in: by its heading, or since nothing but such codes stands in it. */
export const isCurrencies = (heading: string, cells: string[]) => {
  const said = cells.map((cell) => cell.trim()).filter((cell) => cell !== '');

  return (
    /^(valuta|currency)( ?(kod|code))?$/.test(plain(heading)) ||
    (said.every((cell) => /^[A-Z]{3}$/.test(cell)) &&
      said.some((cell) => CURRENCIES.includes(cell)))
  );
};

/**
 * Where each column goes by what its heading says, no two to the same place. What is only called an amount is that, and not its currency. A
 * column that says a currency and not of what goes with the amount, when there is one alone. The ids of another program are none here.
 */
export const meantBy = (
  headings: string[],
  all: Place[],
  called: (place: Place) => string,
  rows: string[][] = [],
) => {
  const taken = new Set<string>();
  const goes = headings.map((heading, column) => {
    const said = plain(heading);
    const cells = rows.map((row) => (row[column] ?? '').trim()).filter(Boolean);
    const isOthers = cells.length > 0 && !cells.some(isId);
    const place = all.find((one) => {
      const { field, part, by } = one;
      const id = idOf(one);
      const names =
        part === 'currency' || by
          ? [called(one), id]
          : [called(one), id, field.name, field.words, called({ field })];

      return (
        !taken.has(id) &&
        said !== '' &&
        names.map(plain).includes(said) &&
        !((by ?? field).type === 'id' && isOthers)
      );
    });
    if (place) taken.add(idOf(place));

    return place && idOf(place);
  });
  const lacks = all.filter(
    (one) =>
      one.part === 'currency' &&
      !taken.has(idOf(one)) &&
      taken.has(idOf({ ...one, part: 'amount' })),
  );
  const at = headings.findIndex(
    (heading, column) =>
      !goes[column] &&
      isCurrencies(
        heading,
        rows.map((row) => row[column] ?? ''),
      ),
  );

  return lacks.length === 1 && at >= 0 ? goes.with(at, idOf(lacks[0])) : goes;
};

/** The choice that a cell means, by its value or by how it is called. */
export const choiceIn = (
  text: string,
  choices: Choice[],
  word: (english: string) => string,
) =>
  choices.find(
    ({ is, words }) =>
      is === text ||
      [is, words ?? is, word(words ?? is)].map(plain).includes(plain(text)),
  )?.is;

/** What a cell of several says: a list as a file from Scope has it, or parted by commas, semicolons or lines. */
export const severalIn = (text: string): string[] => {
  try {
    const list: unknown = JSON.parse(text);
    if (Array.isArray(list)) return list.map(String);
  } catch {
    // It is no such list.
  }

  return text
    .split(/[,;\n]/)
    .map((one) => one.trim())
    .filter((one) => one !== '');
};

const phoneIn = (text: string, country: CountryCode | undefined) => {
  const phone = parsePhoneNumberFromString(text, country);

  return phone?.isPossible() ? phone.number : undefined;
};

/** `acme.se` of `https://www.Acme.se/om`, as the server keeps a web address. */
const hostIn = (text: string): string | undefined => {
  const host = text
    .toLowerCase()
    .replace(/^.*?:\/\//, '')
    .replace(/[/?#].*$/s, '')
    .replace(/^.*?@/, '')
    .replace(/:.*$/, '')
    .replace(/\.$/, '')
    .replace(/^www\.(?=.*\.)/, '');

  return /^([a-z0-9\u0080-\uffff-]{1,63}\.)+(?!\d+$)[a-z0-9\u0080-\uffff-]{1,63}$/.test(
    host,
  )
    ? host
    : undefined;
};

export type Meant = {
  word: (english: string) => string;
  /** What somebody has said that the words in a column mean, by the words. `null` is nothing. */
  choices?: Record<string, string | null>;
};

export type Read = {
  value?: unknown;
  wrong?: true;
  /** What an amount says of its currency, such as `KR`. */
  named?: string[];
};

/** What a cell means for its place. Nothing at all when it is empty, and `wrong` when it cannot be that. */
export const read = (
  cell: string,
  { field: to, part, by }: Place,
  { word, choices }: Meant,
): Read => {
  // What a link is found by is written as the field that has it: a company by its web address, and a colleague by their e-mail.
  const field = by ?? to;
  const country = field.country as CountryCode | undefined;
  const text = cell.replace(/^‍/, '').trim();
  if (text === '') return {};
  const kept = (value: unknown): Read =>
    value === undefined ? { wrong: true } : { value };

  if (part === 'currency') {
    const said = text.toUpperCase();
    const code = { '€': 'EUR', EURO: 'EUR', KRONOR: 'KR' }[said] ?? said;

    return kept(/^([A-Z]{3}|KR)$/.test(code) ? code : undefined);
  }
  switch (field.type) {
    case 'id':
      return kept(isId(text) ? text : undefined);
    case 'money':
      return amountIn(text) ?? { wrong: true };
    case 'number':
      return kept(
        lookOf(field).as === 'percent' ? shareIn(text) : numberIn(text),
      );
    case 'flag':
      return kept(
        YES.has(plain(text)) ? true : NO.has(plain(text)) ? false : undefined,
      );
    case 'date':
      return kept(dayIn(text) ?? dayOf(momentIn(text)));
    case 'time':
      return kept(momentIn(text));
    case 'email':
      return kept(
        /^[^\s@<>,"]+@[^\s@<>,"]+\.[^\s@<>,"]+$/.test(text)
          ? text.toLowerCase()
          : undefined,
      );
    case 'emails': {
      const all = severalIn(text);

      return kept(
        all.every((one) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(one))
          ? all.map((one) => one.toLowerCase())
          : undefined,
      );
    }
    case 'phone':
      return kept(phoneIn(text, country));
    case 'phones': {
      const all = severalIn(text).map((one) => phoneIn(one, country));

      return kept(all.includes(undefined) ? undefined : all);
    }
    case 'web':
      return kept(hostIn(text));
    case 'choice': {
      const { choices: there } = field;
      if (!there) return { value: text };
      const said = choices?.[text];
      if (said === null) return {};

      return kept(said ?? choiceIn(text, there, word));
    }
    case 'choices': {
      const all = severalIn(text);
      const { choices: there } = field;
      if (!there) return { value: all };
      const found = all.map((one) =>
        choices?.[one] === null
          ? null
          : (choices?.[one] ?? choiceIn(one, there, word)),
      );
      if (found.includes(undefined)) return { wrong: true };
      const values = [...new Set(found.filter((one) => one !== null))];

      return values.length === 0 ? {} : { value: values };
    }
    default: {
      const look = field.shown as { as?: string } | null | undefined;

      return look?.as === 'phone'
        ? kept(phoneIn(text, country))
        : { value: text };
    }
  }
};
