import { LOCALE, ZONE, t } from './text.ts';

const day = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });

const dayAndTime = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

const DAY_MS = 86_400_000;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

export const dateText = (iso: string): string => day.format(new Date(iso));

export const dateTimeText = (iso: string): string => dayAndTime.format(new Date(iso));

export function relativeDay(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(then)) / DAY_MS);

  if (days === 0) return t('today');

  if (days === 1) return t('yesterday');

  if (days >= 2 && days <= 6) return t('{count} days ago', { count: days });

  return day.format(then);
}

export const dayValue = (day: Date): string => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

const wall = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONE, dateStyle: 'short', timeStyle: 'short' });

const sendDayWords = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONE, weekday: 'long', day: 'numeric', month: 'long' });

const monthWord = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONE, month: 'long' });

/** The month as it stands in an email that goes then. */
export const monthText = (at: Date): string => monthWord.format(at);

export const localDay = (at: Date): string => wall.format(at).slice(0, 10);

export function localInstant(day: string, time: string): Date {
  const wanted = Date.parse(`${day}T${time}Z`);
  const shown = (guess: number) => Date.parse(`${wall.format(guess).replace(' ', 'T')}Z`);
  const near = wanted - (shown(wanted) - wanted);

  return new Date(near - (shown(near) - wanted));
}

export function sendDay(at: Date, long = false, now: Date = new Date()): string {
  const days = Math.round((Date.parse(localDay(at)) - Date.parse(localDay(now))) / DAY_MS);
  const [near, words] = [days === 0 ? t('today') : days === 1 ? t('tomorrow') : undefined, sendDayWords.format(at)];
  const said = near === undefined ? words : long ? `${near}, ${words}` : near;

  return long ? said.charAt(0).toLocaleUpperCase(LOCALE) + said.slice(1) : said;
}

export const sendTime = (at: Date): string => t('at {time}', { time: wall.format(at).slice(11).replace(':', '.') });

/** The day and the time of day of a moment, as somebody picks them. */
export const slotOf = (at: Date): { day: string; hour: string } => ({ day: localDay(at), hour: wall.format(at).slice(11) });
