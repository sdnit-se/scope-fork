import { isNonEmptyArray } from '@sniptt/guards';
import { type Field, type Kind, type Links } from 'scope';

import { fieldOf } from '@/records/kinds';

/** A record as an answer carries it: its id, and the fields that were asked for. */
export type Row = { id: string; [field: string]: unknown };

/** Fields and their new values, as `change` takes them. A link is written as its id, or as the answer carries it. */
export type Values = Record<string, unknown>;

/** What a field says of how it is written on a screen, beside what it holds. */
export type Look = {
  /** A name is written in its parts, which are the fields that it reads. */
  as?:
    | 'name'
    | 'parts'
    | 'phone'
    | 'web'
    | 'percent'
    | 'short'
    | 'full'
    | 'relative';
  /** The field with the further ones. Both are shown and edited as one, and the first of them stands in this. */
  more?: string;
  /** The field that is written in when somebody changes this one, which is worked out. */
  through?: string;
  decimals?: number;
  /** The currency that a new amount is in. */
  currency?: string;
  lines?: number;
  /** How a date is written, such as `yyyy-MM-dd`. */
  pattern?: string;
  /** A click on an address, a number or a link copies it instead of opening it. */
  copies?: boolean;
};

/** What every record has: when as so long ago, and by whom with what did it where that was no colleague. */
const COMMON: Record<string, Look> = {
  made_at: { as: 'relative' },
  changed_at: { as: 'relative' },
  trashed_at: { as: 'relative' },
  made_by: { more: 'made_via' },
  changed_by: { more: 'changed_via' },
};

export const lookOf = (field: Field) =>
  (field.shown ??
    (field.common ? COMMON[field.name] : undefined) ??
    {}) as Look;

const AHEAD: Record<string, number> = {
  happened: 2,
  blocked_at: 0,
  closed_on: 0,
  pool_consent: 0,
};

/**
 * For a field that says when something was: how many months ahead that may be at most, since a meeting can be written down before it is held.
 * What only Scope fills in, such as the latest activity, has been too.
 */
export const aheadOf = (field: Field | undefined) =>
  field && (AHEAD[field.name] ?? (field.sets ? undefined : 2));

/** Whether a field is worked out of others that somebody writes in, as a name is and an address. */
export const isMade = (field: Field) =>
  ['name', 'parts'].includes(lookOf(field).as ?? '');

/** The fields that a field is shown and edited with, itself first. */
export const partsOf = (field: Field): string[] => {
  const { more, through } = lookOf(field);

  return [
    field.name,
    ...(isMade(field) ? (field.reads ?? []) : more ? [more] : []),
    ...(through ? [through] : []),
  ];
};

/** What a question has to ask for, for a screen to show and edit these fields. */
export const askedFor = (kind: Kind, names: string[]) => [
  ...new Set(
    [kind.label, ...names].flatMap((name) => {
      const field = fieldOf(kind, name);

      return field === undefined
        ? []
        : partsOf(field).filter((part) => fieldOf(kind, part) !== undefined);
    }),
  ),
];

/** Whether a field lists what a note or a task is about, which is picked on it. All other links here are made at their other end. */
export const isAbout = (field: Field) => field.type === 'links' && !field.links;

/** Whether whoever is signed in writes in the field at all, be it in its parts or through another. */
export const isWritten = (kind: Kind, field: Field): boolean => {
  const { through } = lookOf(field);
  const sets = (name: string) => fieldOf(kind, name)?.sets ?? false;

  return (
    isAbout(field) ||
    (isMade(field)
      ? (field.reads ?? []).some(sets)
      : through
        ? sets(through)
        : field.sets)
  );
};

/** Whether whoever is signed in may write the field on this record. */
export const mayEdit = (
  kind: Kind | undefined,
  field: Field | undefined,
  row?: Row | null,
) =>
  kind !== undefined &&
  field !== undefined &&
  kind.may.includes('change') &&
  !row?.trashed_at &&
  isWritten(kind, field);

/** What stands in a field. The server puts a name together, so for a record that is not made yet it is done here. */
export const valueOf = (field: Field, row: Row | null | undefined) =>
  row?.[field.name] ??
  (lookOf(field).as === 'name'
    ? partsOf(field)
        .slice(1)
        .flatMap((part) => row?.[part] || [])
        .join(' ')
    : undefined);

export const isEmpty = (field: Field, row: Row | null | undefined) =>
  (lookOf(field).more === undefined ? [field.name] : partsOf(field)).every(
    (part) => {
      const value = part === field.name ? valueOf(field, row) : row?.[part];

      return (
        value === undefined ||
        value === null ||
        value === '' ||
        (Array.isArray(value) && value.length === 0) ||
        (field.type === 'links' && (value as Links).count === 0)
      );
    },
  );

/** All that stands in a field and in the one with the further ones, the main one first. */
export const allIn = (field: Field, row: Row | null | undefined): string[] =>
  partsOf(field)
    .flatMap((part) => row?.[part] ?? [])
    .filter((one): one is string => typeof one === 'string' && one !== '');

/** What to save when these are to stand in a field and in the one with the further ones. */
export const allAs = (field: Field, all: string[]): Values => {
  const { more } = lookOf(field);
  if (more !== undefined) {
    return {
      [field.name]: all[0] ?? null,
      [more]: all.length > 1 ? all.slice(1) : null,
    };
  }
  if (['emails', 'phones', 'choices'].includes(field.type)) {
    return { [field.name]: isNonEmptyArray(all) ? all : null };
  }

  return { [field.name]: all[0] ?? null };
};

/** What to save for nothing to stand in a field any more, with all that is shown in it. What is not written there cannot be emptied there. */
export const emptied = (kind: Kind, field: Field): Values | undefined => {
  if (field.needed || isAbout(field)) return undefined;
  const names = isMade(field) ? partsOf(field).slice(1) : [field.name, lookOf(field).more ?? field.name];

  return Object.fromEntries(
    names.filter((name) => fieldOf(kind, lookOf(fieldOf(kind, name) ?? field).through ?? name)?.sets).map((name) => [name, null]),
  );
};

/** What a record is called. */
export const nameOf = (
  kind: Kind | undefined,
  row: Row | null | undefined,
): string => {
  const name = row?.[kind?.label ?? 'name'];

  return typeof name === 'string' ? name : '';
};

/** Whether records of a kind can have a picture, which is a file that they lead to. */
export const hasPicture = (kind: Kind | undefined) =>
  kind?.fields.some(({ type, links }) => type === 'link' && links === 'file') ??
  false;

/** The outline of the picture beside a record's name. */
export const shapeOf = (kind: string) =>
  kind === 'company'
    ? 'square'
    : kind === 'task' || kind === 'note'
      ? 'rounded-square'
      : 'circle';

/** What to fill in for a record to be called this. */
export const called = (kind: Kind, name: string): Values => {
  const label = fieldOf(kind, kind.label);
  if (name === '' || label === undefined) return {};
  if (lookOf(label).as === 'name') {
    const [given, ...family] = name.split(/\s+/);

    return { given, family: family.join(' ') || null };
  }

  return isWritten(kind, label)
    ? { [lookOf(label).through ?? label.name]: name }
    : {};
};

/** Whether it is the text of a note or a task, which has an editor that saves by itself. */
export const isWrittenApart = (kind: Kind, field: Field) =>
  (kind.name === 'note' || kind.name === 'task') && field.name === 'body';

/** Whether a field is edited in a list that opens from its cell, and not in a box over it. */
export const opensList = (field: Field) =>
  (field.type === 'choice' || field.type === 'choices') &&
  Boolean(field.choices);
