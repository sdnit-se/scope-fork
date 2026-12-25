import { t } from '@lingui/core/macro';
import { type Field, type Linked, type Where } from 'scope';
import { Temporal } from 'temporal-polyfill';
import { Tag } from 'twenty-ui/primitives/data-display';

import { ChoiceTag, Shown, wordOf } from '@/records/Shown';
import { type Row } from '@/records/values';
import { type Groups } from '@/lists/view';
import { type Group } from '@/lists/totals';

/** What a group is known by: a choice, a day or an id, or `null` for the records without. */
export type Part = { key: string | null; group: Group | undefined };

/** The value that a group stands for, as it is written on a record. */
export const keyOf = (key: unknown): string | null =>
  key === null || key === undefined ? null : typeof key === 'object' ? (key as Linked).id : String(key);

const next = (day: string, per: Groups['per']) => {
  const date = new Date(`${day}T00:00:00Z`);
  if (per === 'day' || per === undefined) date.setUTCDate(date.getUTCDate() + 1);
  else if (per === 'week') date.setUTCDate(date.getUTCDate() + 7);
  else date.setUTCMonth(date.getUTCMonth() + (per === 'month' ? 1 : per === 'quarter' ? 3 : 12));
  return date.toISOString().slice(0, 10);
};

/** The moment when a day begins where the reader is, for a field that holds a time, or the day itself. What comes from another day keeps its hour. */
export const beginningOf = ({ type }: Pick<Field, 'type'>, day: string, zone: string, was?: unknown) => {
  if (type !== 'time') return day;
  const plainTime = typeof was === 'string' ? Temporal.Instant.from(was).toZonedDateTimeISO(zone).toPlainTime() : undefined;
  return Temporal.PlainDate.from(day).toZonedDateTime({ timeZone: zone, plainTime }).toInstant().toString();
};

/**
 * Which place each of these gets for them to stand at `at` among the rows of a column, in the order that they are shown in. Rows without
 * a place stand last, so those above get one too, or what is dropped below them would jump to the top. Those below move on when there is no room.
 */
export const placesFor = (ids: string[], at: number, rows: Row[]): { id: string; place: number }[] => {
  const placeOf = (row: Row | undefined) => (typeof row?.place === 'number' ? row.place : undefined);
  const next = placeOf(rows[at]);
  const moved: { id: string; place: number }[] = [];
  let last: number | undefined;
  const put = (id: string, place: number) => moved.push({ id, place: (last = place) });
  for (const row of rows.slice(0, at)) {
    const place = placeOf(row);
    if (place === undefined) put(row.id, (last ?? 0) + 1);
    else last = place;
  }
  last ??= (next ?? 0) - ids.length - 1;
  const step = next !== undefined && next > last ? (next - last) / (ids.length + 1) : 1;
  for (const id of ids) put(id, last + step);
  for (const row of rows.slice(at)) {
    const place = placeOf(row);
    if (place === undefined || place > last) break;
    put(row.id, last + 1);
  }
  return moved;
};

/** The test for the records of one group. */
export const withinGroup = (groups: Groups, { type }: Field, key: string | null): Where => {
  if (key === null) return { field: groups.by, empty: true };
  if (type === 'date' || type === 'time') return { field: groups.by, from: key, before: next(key, groups.per) };
  return { field: groups.by, is: type === 'flag' ? key === 'true' : key };
};

/** The groups that there can be of a choice or of a yes and no, and none of what cannot be listed beforehand. */
export const everyGroup = ({ type, choices }: Field): (string | null)[] =>
  type === 'choice' ? [...(choices ?? []).filter(({ retired }) => !retired).map(({ is }) => is), null] : type === 'flag' ? ['true', 'false', null] : [];

/**
 * The groups that show, in their order. Choices stand in the order that the company gave them, with those that somebody has
 * arranged first, and the ones without a value last.
 */
export const partsOf = (groups: Groups, field: Field, found: Group[] | undefined): Part[] => {
  const there = new Map((found ?? []).map((group) => [keyOf(group.key), group]));
  const known = groups.shown ?? everyGroup(field).filter((key) => key !== null);
  const isOpen = field.type !== 'choice' && field.type !== 'flag';
  // Whom something belongs to, or when it is, cannot be listed beforehand. Neither can a choice that is no longer offered.
  const others = [...there.keys()].filter((key) => !known.includes(key) && key !== null && (isOpen || groups.shown === undefined));
  const nameOf = (key: string | null) => (there.get(key)?.key as Linked).name ?? '';
  if (field.type === 'link') others.sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'sv'));
  const none = !known.includes(null) && groups.shown === undefined && there.has(null) ? [null] : [];
  return [...known, ...others, ...none]
    .map((key) => ({ key, group: there.get(key) }))
    .filter(({ group }) => !(groups.hide_empty ?? isOpen) || (group?.count ?? 0) > 0);
};

const monthOf = (day: string, per: Groups['per'], locale: string) => {
  const date = new Date(`${day}T00:00:00Z`);
  const said = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);
  if (per === 'year') return said({ year: 'numeric' });
  if (per === 'quarter') return `Q${Math.floor(date.getUTCMonth() / 3) + 1} ${said({ year: 'numeric' })}`;
  return per === 'month' ? said({ month: 'long', year: 'numeric' }) : said({ day: 'numeric', month: 'short', year: 'numeric' });
};

type Named = { field: Field; groups: Groups; part: Part; locale: string };

/** The name of a group where it stands in a sentence. */
export const partWords = ({ field, groups, part: { key, group }, locale }: Named): string => {
  if (key === null) return t`No Value`;
  if (field.type === 'choice') return wordOf(field.choices?.find(({ is }) => is === key) ?? { is: key });
  if (field.type === 'date' || field.type === 'time') return monthOf(key, groups.per, locale);
  if (field.type === 'link') return (group?.key as Linked | undefined)?.name ?? '';
  return key === 'true' ? t`Yes` : key === 'false' ? t`No` : key;
};

/** The name of a group above its records. */
export const PartName = (named: Named) => {
  const { field, part } = named;
  const { key, group } = part;
  if (key === null) return <Tag color="transparent" variant="outline">{partWords(named)}</Tag>;
  if (field.type === 'choice') return <ChoiceTag choice={field.choices?.find(({ is }) => is === key) ?? { is: key }} />;
  if (field.type === 'link') return <Shown field={field} row={{ id: key, [field.name]: group?.key ?? { id: key, name: '' } }} />;
  return <Tag color="gray">{partWords(named)}</Tag>;
};
