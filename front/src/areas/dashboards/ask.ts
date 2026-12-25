import { type Field, type Kind, type Total, type Where } from 'scope';

import { fieldOf, kindOf } from '@/records/kinds';
import { type Chart } from '~/areas/dashboards/layout';

/** The field at the end of a path such as `company.sort`, and nothing when whoever looks may not see it. */
export const fieldAt = (
  kinds: Kind[],
  kind: string,
  path: string | null | undefined,
): Field | undefined => {
  if (!path) return undefined;
  const [first, ...rest] = path.split('.');
  const field = fieldOf(kindOf(kinds, kind), first);

  return rest.length === 0
    ? field
    : fieldAt(kinds, field?.links ?? '', rest.join('.'));
};

/** What a chart asks. A number is one figure and a pie is divided once, whatever it was divided by when it was another kind of chart. */
export const askOf = ({ looks, ask }: Pick<Chart, 'looks' | 'ask'>): Total => {
  const { by, per, then: _then, then_per: _thenPer, ...whole } = ask;
  if (looks === 'number') return whole;

  return looks === 'pie' ? { ...whole, by, per } : ask;
};

const paths = (test: Where | null | undefined): string[] =>
  test === null || test === undefined
    ? []
    : [
        ...(test.field ? [test.field] : []),
        ...[...(test.all ?? []), ...(test.any ?? [])].flatMap(paths),
      ];

/** Whether everything that a question names is there and open to whoever asks. */
export const mayAsk = (kinds: Kind[], ask: Total) =>
  kindOf(kinds, ask.kind) !== undefined &&
  [
    ask.by,
    ask.then,
    ...(ask.sum ?? []),
    ...(ask.figures ?? []).map(({ field }) => field),
    ...paths(ask.where),
  ].every((path) => !path || fieldAt(kinds, ask.kind, path) !== undefined);

/** Both tests, or the one that there is. */
export const both = (
  one: Where | null | undefined,
  other: Where | null | undefined,
): Where | undefined =>
  (one && other ? { all: [one, other] } : (one ?? other)) ?? undefined;

const NEXT = { day: 'D', week: 'W', month: 'M', quarter: 'Q', year: 'Y' };

/** The day on which the next stretch of time begins. */
const after = (from: string, per: keyof typeof NEXT) => {
  const at = new Date(`${from}T00:00:00Z`);
  if (per === 'day') at.setUTCDate(at.getUTCDate() + 1);
  if (per === 'week') at.setUTCDate(at.getUTCDate() + 7);
  if (per === 'month') at.setUTCMonth(at.getUTCMonth() + 1);
  if (per === 'quarter') at.setUTCMonth(at.getUTCMonth() + 3);
  if (per === 'year') at.setUTCFullYear(at.getUTCFullYear() + 1);

  return at.toISOString().slice(0, 10);
};

/** The test that exactly the records behind a bar pass, or nothing when a list cannot ask for them, as for all Mondays. */
export const testFor = (ask: Total, key: unknown): Where | undefined => {
  const { by: field, per } = ask;
  if (!field) return undefined;
  if (key === null || key === undefined) return { field, empty: true };
  if (per) {
    return per in NEXT
      ? {
          field,
          from: key,
          before: after(String(key), per as keyof typeof NEXT),
        }
      : undefined;
  }

  return {
    field,
    is: typeof key === 'object' ? (key as { id: string }).id : key,
  };
};
