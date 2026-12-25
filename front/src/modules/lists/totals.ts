import { t } from '@lingui/core/macro';
import { type Field, type Figure, type Total, useAnswer, scope, type Where } from 'scope';

import { fieldOf, useKind } from '@/records/kinds';
import { type Column } from '@/lists/view';

/** What can stand below a column. */
export const totalsOf = ({ type }: Field): string[] => [
  'count',
  ...(type === 'secret' ? [] : ['empty', 'filled', 'different', 'empty_share', 'filled_share']),
  ...(type === 'flag' ? ['yes', 'no'] : []),
  ...(type === 'number' || type === 'money' ? ['sum', 'average', 'least', 'most'] : []),
  ...(type === 'date' || type === 'time' ? ['least', 'most'] : []),
];

export const totalWords = (total: string, { type }: Pick<Field, 'type'>): string => {
  const isTime = type === 'date' || type === 'time';
  switch (total) {
    case 'count':
      return t`Count all`;
    case 'empty':
      return t`Count empty`;
    case 'filled':
      return t`Count not empty`;
    case 'different':
      return t`Count unique values`;
    case 'empty_share':
      return t`Percent empty`;
    case 'filled_share':
      return t`Percent not empty`;
    case 'yes':
      return t`Count true`;
    case 'no':
      return t`Count false`;
    case 'sum':
      return t`Sum`;
    case 'average':
      return t`Average`;
    case 'least':
      return isTime ? t`Earliest date` : t`Min`;
    case 'most':
      return isTime ? t`Latest date` : t`Max`;
    default:
      return total;
  }
};

const FROM: Record<string, Figure['works']> = {
  empty: 'filled', filled: 'filled', empty_share: 'filled', filled_share: 'filled',
  different: 'different', yes: 'yes', no: 'yes', average: 'average', least: 'least', most: 'most',
};

export type Group = { key: unknown; count: number } & Record<string, unknown>;

/** What is asked of the server for these columns to have something below them. */
const figuresOf = (columns: Column[]) => ({
  sum: columns.filter(({ total }) => total === 'sum').map(({ field }) => field),
  figures: columns.flatMap(({ field, total }) => [
    ...(total && FROM[total] ? [{ works: FROM[total], field }] : []),
    ...(total === 'no' ? [{ works: 'filled' as const, field }] : []),
  ]),
});

/** A total as it is shown: a number, a share, or something of the field's own sort. */
export const figureOf = (group: Group | undefined, { field, total }: Column): { share?: number; count?: number; value?: unknown } => {
  if (!group || !total) return {};
  const filled = Number(group[`filled_${field}`] ?? 0);
  switch (total) {
    case 'count':
      return { count: group.count };
    case 'empty':
      return { count: group.count - filled };
    case 'filled':
      return { count: filled };
    case 'empty_share':
      return { share: group.count === 0 ? 0 : 1 - filled / group.count };
    case 'filled_share':
      return { share: group.count === 0 ? 0 : filled / group.count };
    case 'different':
    case 'yes':
      return { count: Number(group[`${total}_${field}`] ?? 0) };
    case 'no':
      return { count: filled - Number(group[`yes_${field}`] ?? 0) };
    case 'sum':
      return { value: group[field] };
    default:
      return { value: group[`${total}_${field}`] };
  }
};

/** The groups that stood there, with as many rows as stand in them. The figures of one in which there are more or fewer by now wait too. */
const asStood = <T extends { groups: unknown }>(stood: T, now: T): T => {
  const has = new Map((now.groups as Group[]).map((group) => [JSON.stringify(group.key), group]));
  return {
    ...now,
    groups: (stood.groups as Group[]).map((group) => {
      const its = has.get(JSON.stringify(group.key));
      return its?.count === group.count ? its : group;
    }),
  };
};

type Asked = { kind: string; where?: Where; trashed: boolean; columns: Column[]; by?: string; per?: Total['per'] };

/**
 * How many records there are, as one or for each group, with what stands below the columns. A view that everybody sees can have a figure below
 * what is closed to whoever looks, and the server refuses a whole question that has one of those.
 */
export const useTotals = ({ kind: name, where, trashed, columns, by, per }: Asked | { kind?: undefined } & Partial<Asked>) => {
  const kind = useKind(name);
  const ask = name === undefined ? undefined : { kind: name, where, trashed, by, per, ...figuresOf((columns ?? []).filter(({ field }) => fieldOf(kind, field))) };
  const { answer } = useAnswer(
    async () => ({ ...(ask ? (await scope.act('total', ask)).answer : { groups: [], rests: [] }), by, per }),
    JSON.stringify(ask ?? null),
    asStood,
  );
  // The answer before this one stands until the next one comes, but groups by something else are none of these.
  return ask === undefined || answer?.by !== by || answer?.per !== per ? undefined : (answer?.groups as Group[] | undefined);
};
