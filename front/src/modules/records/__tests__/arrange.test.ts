import { field, kind } from '@/records/__tests__/cell';
import {
  groupsIn,
  linesOf,
  moved,
  withBlock,
  withTab,
} from '@/records/arrange/changes';
import { type Layout, layoutOf } from '@/records/page/layout';
import { type Page, pageChanges, unarranged } from '@/records/page/pages';

const deal = kind('deal', [field('name'), field('place'), field('amount')]);

const layout: Layout = {
  tabs: [
    {
      id: 'home',
      title: 'Home',
      blocks: [
        { id: 'a', type: 'fields' },
        { id: 'b', type: 'notes' },
      ],
    },
    { id: 'more', title: 'More', blocks: [] },
  ],
};
const page: Page = {
  id: 'p1',
  name: null,
  sort: 'record',
  kind: 'deal',
  layout,
};

it('takes fields past each other, into another group, and out of sight', () => {
  const groups = [
    { title: 'One', fields: ['a', 'b'] },
    { title: 'Two', fields: ['c'] },
  ];
  const lines = linesOf(groups, ['d'], true);
  const at = (id: string) => lines.findIndex((line) => line.id === id);

  expect(groupsIn(lines)).toEqual({ groups, hidden: ['d'] });
  expect(groupsIn(moved(lines, at('a'), at('c')))).toEqual({
    groups: [
      { title: 'One', fields: ['b'] },
      { title: 'Two', fields: ['c', 'a'] },
    ],
    hidden: ['d'],
  });
  expect(groupsIn(moved(lines, at('a'), at('hides'))).hidden).toEqual([
    'a',
    'd',
  ]);
  // The fields of a group whose heading is taken away stay in the one before it.
  expect(groupsIn(lines.toSpliced(at('title-1'), 1)).groups).toEqual([
    { title: 'One', fields: ['a', 'b', 'c'] },
  ]);
});

it('shows fields again that stood above no heading', () => {
  expect(groupsIn(linesOf([{ fields: ['a'] }], [], false))).toEqual({
    groups: [{ fields: ['a'] }],
    hidden: [],
  });
});

it('saves a page once, only what was changed, against what somebody saw', () => {
  const next = withBlock(layout, 'b', () => []);

  expect(pageChanges({ 'record.deal': layout }, [page], [deal])).toEqual([]);
  expect(pageChanges({ 'record.deal': next }, [page], [deal])).toEqual([
    { kind: 'page', id: 'p1', set: { layout: next }, from: { layout } },
  ]);
  expect(pageChanges({ 'record.deal': next }, [], [deal])).toEqual([
    {
      kind: 'page',
      id: expect.any(String),
      make: true,
      set: { sort: 'record', kind: 'deal', layout: next },
    },
  ]);
});

it('keeps no page that is as Scope brings it', () => {
  const usual = unarranged('record', deal, [deal]);

  expect(pageChanges({ 'record.deal': usual }, [page], [deal])).toEqual([
    { kind: 'page', id: 'p1', trash: true },
  ]);
  expect(pageChanges({ 'record.deal': usual }, [], [deal])).toEqual([]);
});

it('keeps how the first tab stands and which one is open first', () => {
  expect(layoutOf({ ...layout, left: false, opens: 'more' })).toEqual({
    ...layout,
    left: false,
    opens: 'more',
  });
  expect(withTab(layout, 'home', () => []).tabs).toHaveLength(1);
});
