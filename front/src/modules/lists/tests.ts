import { plural, t } from '@lingui/core/macro';
import { type Field, type Holds, type Where } from 'scope';

/** One test on a field, as somebody sets it: what is asked of it, and with what value. */
export type Test = { field: string; asks: Asks; value?: unknown };

export type Asks =
  | 'is' | 'not' | 'has' | 'hasnt' | 'from' | 'to' | 'before'
  | 'near' | 'past' | 'future' | 'today' | 'empty' | 'filled';

/** A stretch of time counted from now, such as the past 7 days or this month. */
export type Stretch = { way: 'past' | 'this' | 'next'; many: number; unit: Unit };
export type Unit = 'day' | 'week' | 'month' | 'quarter' | 'year';

const TEXT: Asks[] = ['has', 'hasnt', 'empty', 'filled'];
const AMOUNT: Asks[] = ['from', 'to', 'is', 'not', 'empty', 'filled'];
const DAY: Asks[] = ['is', 'near', 'past', 'future', 'today', 'before', 'from', 'empty', 'filled'];
const ONE_OF: Asks[] = ['is', 'not', 'empty', 'filled'];

const MAY: Record<Holds, Asks[]> = {
  text: TEXT, prose: TEXT, email: TEXT, emails: TEXT, phone: TEXT, phones: TEXT, web: TEXT, id: ['is'],
  number: AMOUNT, money: AMOUNT, flag: ['is'], date: DAY, time: DAY,
  choice: ONE_OF, choices: ONE_OF, link: ONE_OF, any: ONE_OF, links: ONE_OF,
  data: ['empty', 'filled'], secret: ['empty', 'filled'],
};

/** What can be asked of a field, the most usual first. */
export const asksOf = (field: Field): Asks[] =>
  field.type === 'choices' && !field.choices ? TEXT_LIST : MAY[field.type];
const TEXT_LIST: Asks[] = ['is', 'not', 'empty', 'filled'];

/** Whether it says all there is to say without a value. */
export const isWhole = (asks: Asks) => ['past', 'future', 'today', 'empty', 'filled'].includes(asks);

export const wordsOf = (asks: Asks, { type }: Pick<Field, 'type'>): string => {
  switch (asks) {
    case 'is':
      return type === 'choices' || type === 'links' ? t`Contains` : t`Is`;
    case 'not':
      return type === 'choices' || type === 'links' ? t`Doesn't contain` : t`Is not`;
    case 'has':
      return t`Contains`;
    case 'hasnt':
      return t`Doesn't contain`;
    case 'from':
      return type === 'date' || type === 'time' ? t`Is after or equal` : t`Greater than or equal`;
    case 'to':
      return t`Less than or equal`;
    case 'before':
      return t`Is before`;
    case 'near':
      return t`Is relative`;
    case 'past':
      return t`Is in past`;
    case 'future':
      return t`Is in future`;
    case 'today':
      return t`Is today`;
    case 'empty':
      return t`Is empty`;
    case 'filled':
      return t`Is not empty`;
  }
};

const STARTS: Record<Unit, [start: string, many: number, letter: string]> = {
  day: ['today', 1, 'd'],
  week: ['week', 1, 'w'],
  month: ['month', 1, 'm'],
  quarter: ['quarter', 3, 'm'],
  year: ['year', 1, 'y'],
};

const after = (start: string, count: number, letter: string) =>
  count === 0 ? start : `${start}${count > 0 ? '+' : '-'}${Math.abs(count)}${letter}`;

/** The whole days, weeks or months before this one, after it, or this one itself. */
const spanOf = ({ way, many, unit }: Stretch) => {
  const [start, times, letter] = STARTS[unit];
  const [from, before] = way === 'past' ? [-many, 0] : way === 'next' ? [1, many + 1] : [0, 1];
  return { from: after(start, from * times, letter), before: after(start, before * times, letter) };
};

const stretchOf = (from: unknown, before: unknown): Stretch | undefined => {
  const read = (text: unknown) => /^(today|week|month|quarter|year)?(?:([+-]\d+)([dwmy]))?$/.exec(String(text));
  const [a, b] = [read(from), read(before)];
  if (!a || !b || from === undefined || before === undefined) return undefined;
  const unit = (Object.keys(STARTS) as Unit[]).find((one) => STARTS[one][0] === (a[1] ?? 'today'));
  if (unit === undefined || (b[1] ?? 'today') !== STARTS[unit][0]) return undefined;
  const [, times] = STARTS[unit];
  const [start, end] = [Number(a[2] ?? 0) / times, Number(b[2] ?? 0) / times];
  if (start === 0 && end === 1) return { way: 'this', many: 1, unit };
  if (end === 0 && start < 0) return { way: 'past', many: -start, unit };
  if (start === 1 && end > 1) return { way: 'next', many: end - 1, unit };
  return undefined;
};

const dayAfter = (day: string) => new Date(Date.parse(`${day.slice(0, 10)}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

const isNothing = (value: unknown) =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);

/** The question that a test is, or nothing while no value has been chosen. */
export const whereOf = ({ field, asks, value }: Test, holds: Holds): Where | undefined => {
  switch (asks) {
    case 'empty':
      return { field, empty: true };
    case 'filled':
      return { field, empty: false };
    case 'today':
      return { field, from: 'today', before: 'today+1d' };
    case 'past':
      return { field, before: holds === 'date' ? 'today' : 'now' };
    case 'future':
      return { field, from: holds === 'date' ? 'today+1d' : 'now' };
  }
  if (isNothing(typeof value === 'string' ? value.trim() : value)) return undefined;
  switch (asks) {
    case 'near':
      return { field, ...spanOf(value as Stretch) };
    case 'is':
      if (holds === 'money') return { field, from: value, to: value };
      return holds === 'time' ? { field, from: value, before: dayAfter(String(value)) } : { field, is: value };
    case 'not':
      return holds === 'money' ? { none: [{ field, from: value, to: value }] } : { field, not: value };
    case 'has':
      return { field, has: String(value).trim() };
    case 'hasnt':
      return { none: [{ field, has: String(value).trim() }] };
    default:
      return { field, [asks]: value };
  }
};

/** What somebody would have set to ask this, or nothing when it is more than one test on a field. */
export const testOf = (where: Where): Test | undefined => {
  const { all, any, none, words, field, ...asked } = where;
  if (none?.length === 1 && !field && !all && !any && words === undefined) {
    const one = testOf(none[0]);
    if (one?.asks === 'has') return { ...one, asks: 'hasnt' };
    if (one?.asks === 'is') return { ...one, asks: 'not' };
    return undefined;
  }
  if (field === undefined || field === null || all || any || none || words !== undefined) return undefined;
  const said = Object.entries(asked).filter(([, value]) => value !== undefined && value !== null);
  const [name, value] = said[0] ?? [];
  if (said.length === 1) {
    if (name === 'empty') return { field, asks: value ? 'empty' : 'filled' };
    if (name === 'before' && (value === 'now' || value === 'today')) return { field, asks: 'past' };
    if (name === 'from' && (value === 'now' || value === 'today+1d')) return { field, asks: 'future' };
    return { field, asks: name as Asks, value };
  }
  if (said.length !== 2 || asked.from === undefined) return undefined;
  if (asked.to !== undefined) return asked.to === asked.from ? { field, asks: 'is', value: asked.from } : undefined;
  if (asked.from === 'today' && (asked.before === 'today+1d' || asked.before === '+1d')) return { field, asks: 'today' };
  const near = stretchOf(asked.from, asked.before);
  if (near) return { field, asks: 'near', value: near };
  return typeof asked.from === 'string' && dayAfter(asked.from) === asked.before ? { field, asks: 'is', value: asked.from } : undefined;
};

/** The tests that stand together in a question. A group within it stays a question of its own. */
export const testsIn = (where: Where | undefined): Where[] => {
  if (where === undefined || Object.keys(where).length === 0) return [];
  const { all, ...rest } = where;
  return all && Object.values(rest).every((one) => one === undefined) ? all : [where];
};

export const stretchWords = ({ way, many, unit }: Stretch): string => {
  if (way === 'this') return { day: t`Today`, week: t`This week`, month: t`This month`, quarter: t`This quarter`, year: t`This year` }[unit];
  const length = {
    day: plural(many, { one: '# day', other: '# days' }),
    week: plural(many, { one: '# week', other: '# weeks' }),
    month: plural(many, { one: '# month', other: '# months' }),
    quarter: plural(many, { one: '# quarter', other: '# quarters' }),
    year: plural(many, { one: '# year', other: '# years' }),
  }[unit];
  return way === 'past' ? t`Past ${length}` : t`Next ${length}`;
};
