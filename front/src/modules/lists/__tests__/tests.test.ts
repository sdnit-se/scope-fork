import { type Kind, type Where } from 'scope';

import { fromAddress } from '@/lists/address';
import { partsOf, withinGroup } from '@/lists/groups';
import { type Test, testOf, testsIn, whereOf } from '@/lists/tests';
import { figureOf } from '@/lists/totals';
import { valuesFor } from '@/lists/useNew';
import { columnsOf, orderOf, viewOf } from '@/lists/view';

const field = (name: string, type: string, more = {}) => ({ name, words: name, type, one: false, needed: false, fixed: false, common: false, sets: true, ...more });
const kind = {
  name: 'deal', words: 'Deals', label: 'name', may: ['see', 'make', 'change'],
  fields: [
    field('name', 'text'), field('amount', 'money'), field('closes', 'date'), field('made_at', 'time', { sets: false }), field('won', 'flag'),
    field('stage', 'choice', { choices: [{ is: 'first' }, { is: 'second' }, { is: 'old', retired: true }] }), field('owner', 'link', { links: 'member' }), field('tags', 'choices'),
  ],
} as unknown as Kind;
const holds = (name: string) => kind.fields.find((one) => one.name === name)!.type;

// What somebody sets is what they find again when the view is opened, and what the server is asked.
const SAID: [Test, Where | undefined][] = [
  [{ field: 'name', asks: 'has', value: 'öst' }, { field: 'name', has: 'öst' }],
  [{ field: 'name', asks: 'hasnt', value: 'öst' }, { none: [{ field: 'name', has: 'öst' }] }],
  [{ field: 'stage', asks: 'is', value: ['first', 'second'] }, { field: 'stage', is: ['first', 'second'] }],
  [{ field: 'stage', asks: 'not', value: ['first'] }, { field: 'stage', not: ['first'] }],
  [{ field: 'owner', asks: 'is', value: ['me'] }, { field: 'owner', is: ['me'] }],
  [{ field: 'amount', asks: 'from', value: 100 }, { field: 'amount', from: 100 }],
  [{ field: 'amount', asks: 'to', value: 100 }, { field: 'amount', to: 100 }],
  [{ field: 'amount', asks: 'is', value: 100 }, { field: 'amount', from: 100, to: 100 }],
  [{ field: 'closes', asks: 'near', value: { way: 'past', many: 7, unit: 'day' } }, { field: 'closes', from: 'today-7d', before: 'today' }],
  [{ field: 'closes', asks: 'near', value: { way: 'next', many: 2, unit: 'quarter' } }, { field: 'closes', from: 'quarter+3m', before: 'quarter+9m' }],
  [{ field: 'closes', asks: 'near', value: { way: 'this', many: 1, unit: 'month' } }, { field: 'closes', from: 'month', before: 'month+1m' }],
  [{ field: 'made_at', asks: 'is', value: '2026-12-31' }, { field: 'made_at', from: '2026-12-31', before: '2027-01-01' }],
  [{ field: 'made_at', asks: 'past' }, { field: 'made_at', before: 'now' }],
  [{ field: 'closes', asks: 'future' }, { field: 'closes', from: 'today+1d' }],
  [{ field: 'closes', asks: 'today' }, { field: 'closes', from: 'today', before: 'today+1d' }],
  [{ field: 'closes', asks: 'empty' }, { field: 'closes', empty: true }],
  [{ field: 'closes', asks: 'filled' }, { field: 'closes', empty: false }],
];

it.each(SAID)('asks %j and reads it back', (test, where) => {
  expect(whereOf(test, holds(test.field))).toEqual(where);
  expect(testOf(where!)).toEqual(test);
});

it('asks nothing while a test has no value, and leaves alone what is more than one test', () => {
  expect(whereOf({ field: 'name', asks: 'has', value: '' }, 'text')).toBeUndefined();
  expect(whereOf({ field: 'name', asks: 'hasnt', value: ' ' }, 'text')).toBeUndefined();
  expect(whereOf({ field: 'name', asks: 'has', value: ' öst ' }, 'text')).toEqual({ field: 'name', has: 'öst' });
  expect(whereOf({ field: 'stage', asks: 'is', value: [] }, 'choice')).toBeUndefined();
  expect(testOf({ any: [{ field: 'name', has: 'a' }, { field: 'name', has: 'b' }] })).toBeUndefined();
  expect(testOf({ field: 'closes', from: '2026-01-01', before: '2026-03-01' })).toBeUndefined();
  expect(testsIn({ all: [{ field: 'name', has: 'a' }, { words: 'x' }] })).toHaveLength(2);
  expect(testsIn({ any: [{ field: 'name', has: 'a' }] })).toHaveLength(1);
});

it('gives a new record what the list asks for', () => {
  const me = { id: 'm', name: 'Me' };
  const where = { all: [{ field: 'stage', is: ['second', 'first'] }, { field: 'owner', is: ['me'] }, { field: 'amount', from: 100 }, { field: 'closes', from: 'today-7d', before: 'today' }, { field: 'made_at', empty: false }, { field: 'tags', is: ['a', 'b'] }] };
  expect(valuesFor(kind, where, me)).toEqual({ stage: 'second', owner: me, amount: { amount: 100, currency: 'SEK' }, tags: ['a'] });
});

it('puts groups in the order that the company gave its choices, and those without one last', () => {
  const stage = kind.fields.find(({ name }) => name === 'stage')!;
  const found = [{ key: null, count: 1 }, { key: 'old', count: 2 }, { key: 'second', count: 3 }];
  const keys = (groups: object) => partsOf({ by: 'stage', ...groups }, stage, found).map(({ key }) => key);
  expect(keys({})).toEqual(['first', 'second', 'old', null]);
  expect(keys({ hide_empty: true })).toEqual(['second', 'old', null]);
  expect(keys({ shown: ['second', null] })).toEqual(['second', null]);
  expect(withinGroup({ by: 'closes', per: 'month' }, kind.fields[2], '2026-12-01')).toEqual({ field: 'closes', from: '2026-12-01', before: '2027-01-01' });
  expect(withinGroup({ by: 'stage' }, stage, null)).toEqual({ field: 'stage', empty: true });
});

it('reads the tests in an address of the old program and in one of its own', () => {
  const said = fromAddress(new URLSearchParams('viewId=1&filter[stage][IS]=first&filter[gone][IS]=x&sort=-amount'), kind);
  expect(said?.tried).toEqual({ where: { field: 'stage', is: 'first' }, order: ['-amount'] });
  expect(said?.rest.toString()).toBe('viewId=1');
  expect(fromAddress(new URLSearchParams(`where=${JSON.stringify({ field: 'name', has: 'a' })}&order=name,-amount`), kind)?.tried).toEqual({ where: { field: 'name', has: 'a' }, order: ['name', '-amount'] });
  expect(fromAddress(new URLSearchParams('viewId=1'), kind)).toBeUndefined();
});

it('works out shares and counts from what the server gives', () => {
  const group = { key: null, count: 8, filled_closes: 6, yes_won: 1, filled_won: 4, amount: { SEK: 5 }, average_amount: { SEK: 2 } };
  const all = (field: string, total: string) => figureOf(group, { field, total });
  expect([all('closes', 'empty'), all('closes', 'empty_share'), all('closes', 'filled'), all('won', 'no'), all('name', 'count')]).toEqual([{ count: 2 }, { share: 0.25 }, { count: 6 }, { count: 3 }, { count: 8 }]);
  expect([all('amount', 'sum'), all('amount', 'average')]).toEqual([{ value: { SEK: 5 } }, { value: { SEK: 2 } }]);
});

it('sorts without what is closed to whoever looks', () => {
  expect(orderOf(kind, ['-hidden', 'name'])).toEqual(['name']);
  expect(orderOf(kind, ['-hidden'])).toEqual(['-made_at']);
});

it('gives a table for which nobody has chosen columns the usual ones', () => {
  const view = { id: 'v', name: 'Old', looks: 'table', ask: { kind: 'deal' }, columns: null };
  const names = (row: object) => columnsOf(kind, viewOf(row as Parameters<typeof viewOf>[0])).map(({ field: { name } }) => name);
  expect(names(view).slice(0, 2)).toEqual(['name', 'amount']);
  expect(names({ ...view, columns: [{ field: 'stage' }] })).toEqual(['stage']);
  expect(names({ ...view, looks: 'board' })).toEqual([]);
});
