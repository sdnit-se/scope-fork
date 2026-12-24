import { type Total, type Where } from 'scope';

/** What a dashboard keeps in its field `layout`. */
export type Layout = { tabs: Tab[] };

export type Tab = {
  id: string;
  title: string;
  icon?: string | null;
  blocks: Block[];
};

/** Where a block stands on a grid of twelve columns, counted from nothing. */
export type At = { row: number; column: number; rows: number; columns: number };

type Placed = { id: string; title: string; at: At };

export type Order =
  | 'key'
  | '-key'
  | 'name'
  | '-name'
  | 'value'
  | '-value'
  /** One by one, by their keys. Those that are not named come last. */
  | string[];

export type Chart = Placed & {
  type: 'chart';
  looks: 'number' | 'bars' | 'lines' | 'pie';
  /** The question itself, as `total` takes it. It works out the one figure that is drawn, or else it counts. */
  ask: Total;
  /** How large a part of them passes this test too, instead of how many they are. */
  share?: Where;
  order?: Order;
  then_order?: Order;
  /** The name of a colour. Without one each choice has its own, and all else the colours in their turn. */
  color?: string;
  /** Leaves out what has no value, and stretches of time and choices where there is nothing. */
  skip_empty?: boolean;
  /** Bars that lie down. */
  lying?: boolean;
  /** One upon the other, and not side by side. */
  stacked?: boolean;
  /** Each with all that came before it. */
  running?: boolean;
  /** Writes each figure beside what it is drawn as. */
  values?: boolean;
  no_legend?: boolean;
  /** The whole of a pie, in its middle. */
  whole?: boolean;
  /** Which axes say what they are. */
  axes?: 'x' | 'y' | 'both';
  least?: number;
  most?: number;
  /** Every digit, and not `12,3m`. */
  exact?: boolean;
  before?: string;
  after?: string;
};

/** The rows of a view. Whoever changes the view changes this too. */
export type Table = Placed & {
  type: 'table';
  view?: string;
  limit?: number;
  /** Whether somebody can write in its cells there and then. */
  edits?: boolean;
};

/** Text as the editor keeps it. */
export type Text = Placed & { type: 'text'; body?: unknown };

/** A page from somewhere else. */
export type Web = Placed & { type: 'web'; address?: string };

export type Block = Chart | Table | Text | Web;

/** What is kept, whatever somebody or some program has written there. */
export const layoutOf = (kept: unknown): Layout => {
  const tabs = (kept as Layout | null)?.tabs;

  return {
    tabs: (Array.isArray(tabs) ? tabs : []).map((tab, at) => ({
      ...tab,
      id: tab.id ?? `tab-${at}`,
      blocks: (Array.isArray(tab.blocks) ? tab.blocks : []).map(
        (block, nr) => ({ ...block, id: block.id ?? `block-${at}-${nr}` }),
      ),
    })),
  };
};

export const COLUMNS = 12;

/** The first row under everything on the tab. */
export const below = (blocks: Block[]) =>
  Math.max(0, ...blocks.map(({ at }) => at.row + at.rows));

/** The periods that a reader can choose between, as the ends of a span. */
export const PERIODS = {
  today: { from: 'today', before: 'today+1d' },
  this_week: { from: 'week', before: 'week+1w' },
  last_week: { from: 'week-1w', before: 'week' },
  last_30_days: { from: 'today-29d', before: 'today+1d' },
  this_quarter: { from: 'quarter', before: 'quarter+3m' },
  this_year: { from: 'year', before: 'year+1y' },
} as const;

export type Period = keyof typeof PERIODS;

const COUNTED = /^(now|hour|today|week|month|quarter|year)?([+-]\d+[hdwmy])?$/;

const isPeriod = ({ from, before }: Where) =>
  [from, before].every(
    (end) => typeof end === 'string' && end !== '' && COUNTED.test(end),
  );

const spans = (test: Where | null | undefined): Where[] =>
  test === null || test === undefined
    ? []
    : [
        ...(isPeriod(test) ? [test] : []),
        ...(test.all ?? []).flatMap(spans),
        ...(test.any ?? []).flatMap(spans),
      ];

const spansOn = ({ tabs }: Layout) =>
  tabs.flatMap(({ blocks }) =>
    blocks.flatMap((block) =>
      block.type === 'chart' ? spans(block.ask.where) : [],
    ),
  );

/** Whether any chart counts from the day it is, so that a reader has a period to choose. */
export const hasPeriod = (layout: Layout) => spansOn(layout).length > 0;

/** The period that all charts have as they are kept, or nothing when they differ or have one of their own. */
export const keptPeriod = (layout: Layout): Period | undefined => {
  const all = spansOn(layout);

  return (Object.keys(PERIODS) as Period[]).find((name) =>
    all.every(
      ({ from, before }) =>
        from === PERIODS[name].from && before === PERIODS[name].before,
    ),
  );
};

/** The test with every span that is counted from today put to the period. */
export const inPeriod = (test: Where, period: Period): Where => ({
  ...test,
  ...(isPeriod(test) && PERIODS[period]),
  ...(test.all && { all: test.all.map((one) => inPeriod(one, period)) }),
  ...(test.any && { any: test.any.map((one) => inPeriod(one, period)) }),
});
