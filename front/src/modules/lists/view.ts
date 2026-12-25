import { type Field, type Kind, type Linked, type Where } from 'scope';

import { fieldOf } from '@/records/kinds';
import { type Row } from '@/records/values';

/** A column of a table, and what stands below it. */
export type Column = { field: string; width?: number; total?: string };

/** The columns of a board, the groups of a table, or the days of a calendar and how much of it shows. */
export type Groups = {
  by: string;
  per?: 'day' | 'week' | 'month' | 'quarter' | 'year';
  /** The ones that show, in their order. Without it all do. */
  shown?: (string | null)[];
  total?: { field?: string; total: string };
  hide_empty?: boolean;
  compact?: boolean;
  width?: number;
};

export type Looks = 'table' | 'board' | 'calendar' | 'list';

/** A list or a board that somebody has given a name, with the question that it asks. */
export type View = {
  id: string;
  name: string | null;
  icon: string | null;
  looks: Looks;
  ask: { kind: string; where?: Where; order?: string[] };
  columns: Column[];
  groups: Groups | null;
  owner: Linked | null;
};

export const VIEW_FIELDS = ['name', 'icon', 'looks', 'ask', 'kind', 'columns', 'groups', 'place', 'owner'];

export const viewOf = (row: Row): View => ({
  ...(row as unknown as View),
  columns: (row.columns ?? []) as Column[],
  groups: (row.groups ?? null) as Groups | null,
});

/** Fields that somebody can have a column of. `blocks` is the text of a note as its editor keeps it, and nobody else reads that. */
export const shownFields = (kind: Kind) =>
  kind.fields.filter(({ name, type }) => type !== 'secret' && type !== 'data' && !['id', 'place', 'blocks'].includes(name));

/** All records of a kind, for one that has no view that everybody sees. */
export const wholeKind = (kind: Kind): View => {
  const own = shownFields(kind).filter(({ common, name }) => !common && name !== kind.label);
  const label = fieldOf(kind, kind.label);
  return {
    id: `all.${kind.name}`,
    name: null,
    icon: null,
    looks: 'table',
    ask: { kind: kind.name },
    columns: [...(label ? [label] : []), ...own.slice(0, 7)].map(({ name }) => ({ field: name })),
    groups: null,
    owner: null,
  };
};

/** Whether the view is a record of its own, or only what a kind without one is shown as. */
export const isKept = (view: View) => !view.id.startsWith('all.');

export const DEFAULT_WIDTH = 150;
export const LEAST_WIDTH = 104;

/**
 * The columns with their fields. What somebody may not see, or what is gone, is not there. A table for which nobody has chosen any has the
 * usual ones, or its rows would be empty.
 */
export const columnsOf = (kind: Kind, view: View) => {
  const seen = (columns: Column[]) =>
    columns.flatMap((column) => {
      const field = fieldOf(kind, column.field);
      return field && field.type !== 'secret'
        ? [{ ...column, field, width: Math.max(column.width ?? DEFAULT_WIDTH, LEAST_WIDTH) }]
        : [];
    });
  const own = seen(view.columns);
  return own.length === 0 && view.looks === 'table' ? seen(wholeKind(kind).columns) : own;
};
export type Shown = ReturnType<typeof columnsOf>[number];

/**
 * What a list is sorted by when nobody has said: the order somebody gave the records by hand, or the newest first. A view
 * may be sorted by what is closed to whoever looks, and then it does without that.
 */
export const orderOf = (kind: Kind, order: string[] | undefined) => {
  const seen = (order ?? []).filter((one) => fieldOf(kind, sortOf(one).field));
  return seen.length > 0 ? seen : fieldOf(kind, 'place') ? ['place'] : ['-made_at'];
};

export const sortOf = (order: string) => ({ field: order.replace(/^-/, ''), down: order.startsWith('-') });

export const maySort = ({ type }: Field) =>
  !['data', 'prose', 'secret', 'choices', 'emails', 'phones', 'any', 'links', 'id'].includes(type);

/** Whether records can stand in columns by it. */
export const mayGroup = ({ type, choices }: Field) =>
  type === 'link' || type === 'flag' || type === 'date' || type === 'time' || (type === 'choice' && choices !== null);

/** Several tests at once. Nothing is asked for what is no test. */
export const both = (...tests: (Where | null | undefined | false)[]): Where | undefined => {
  const all = tests.filter((one): one is Where => Boolean(one) && Object.keys(one as Where).length > 0);
  return all.length > 1 ? { all } : all[0];
};

/**
 * The groups without the choices that have been taken away since somebody chose which ones show. What they chose lies in their browser and still
 * names them, and the server refuses a question that does. When none is left of them, all show again.
 */
export const groupsNow = (kind: Kind, groups: Groups | null): Groups | null => {
  const choices = groups && fieldOf(kind, groups.by)?.choices;
  if (!groups?.shown || !choices) return groups;
  const there = groups.shown.filter((key) => key === null || choices.some(({ is }) => is === key));
  return { ...groups, shown: there.length === 0 && groups.shown.length > 0 ? undefined : there };
};

/**
 * The test for the records whose columns or groups show, for a list that hides some of them. What nobody sees there is not counted, and it is
 * not picked with all the others. Whom something belongs to cannot be listed beforehand, so of those all show.
 */
export const withinShown = (kind: Kind, { groups }: Pick<View, 'groups'>): Where | undefined => {
  const type = groups && fieldOf(kind, groups.by)?.type;
  if (!groups?.shown || (type !== 'choice' && type !== 'flag')) return undefined;
  const { by, shown } = groups;
  // Another order of the columns is no other question.
  const some: Where = { field: by, is: shown.filter((key) => key !== null).sort().map((key) => (type === 'flag' ? key === 'true' : key)) };
  return shown.includes(null) ? { any: [some, { field: by, empty: true }] } : some;
};
