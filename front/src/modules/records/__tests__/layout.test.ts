import { field, kind } from '@/records/__tests__/cell';
import {
  type FieldsBlock,
  groupsOf,
  layoutOf,
  seenBy,
  usual,
} from '@/records/page/layout';

const person = kind('person', [
  field('given'),
  field('family'),
  field('name', { shown: { as: 'name' }, reads: ['given', 'family'] }),
  field('email', { type: 'email', shown: { more: 'more_emails' } }),
  field('more_emails', { type: 'emails' }),
  field('title'),
  field('city'),
  field('c_shoe_size'),
  field('deals', { type: 'links', links: 'deal', reads: ['deal.contact'] }),
  field('made_at', { type: 'time', common: true }),
  field('picture', { type: 'link', links: 'file', sets: false }),
  field('merged_into', { type: 'link', links: 'person' }),
  field('address', { type: 'link', links: 'address', sets: false }),
]);
const block = (more: Partial<FieldsBlock>): FieldsBlock => ({
  id: 'fields',
  type: 'fields',
  ...more,
});

it('puts fields that the page does not name where the page says', () => {
  const groups = [{ title: 'Work', fields: ['title', 'gone'] }];

  expect(groupsOf(block({ groups }), person)).toEqual({
    groups: [{ title: 'Work', fields: ['title'] }],
    more: ['email', 'city', 'c_shoe_size'],
  });
  expect(groupsOf(block({ groups, rest: 'shown' }), person)).toEqual({
    groups: [{ title: 'Work', fields: ['title', 'c_shoe_size'] }],
    more: ['email', 'city'],
  });
  expect(
    groupsOf(block({ groups, more: ['city'], rest: 'none' }), person),
  ).toEqual({ groups: [{ title: 'Work', fields: ['title'] }], more: ['city'] });
});

it('has a new group stand there before it has a field, for whoever arranges the page', () => {
  const groups = [
    { title: 'Work', fields: ['title'] },
    { title: '', fields: [] },
  ];
  expect(groupsOf(block({ groups, rest: 'none' }), person).groups).toEqual(
    groups,
  );
});

it('shows all fields of a kind that nobody has arranged, but not those edited with another', () => {
  expect(groupsOf(block({}), person)).toEqual({
    groups: [
      { title: undefined, fields: ['email', 'title', 'city', 'c_shoe_size'] },
    ],
    more: [],
  });
});

it('makes a page of what links to the record, and of what every record can have', () => {
  const layout = usual(person, [
    person,
    kind('about', []),
    kind('note', []),
    kind('file', []),
  ]);

  expect(layout.tabs.map(({ id }) => id)).toEqual([
    'home',
    'mail',
    'timeline',
    'notes',
    'files',
  ]);
  expect(layout.tabs[0].blocks.map(({ id }) => id)).toEqual([
    'fields',
    'deals',
  ]);
});

it('leaves out a tab when there is nothing left to show in it', () => {
  const layout = layoutOf({
    opens: 'notes',
    tabs: [
      { title: 'Home', blocks: [{ type: 'fields' }, { type: 'secret' }] },
      { id: 'notes', title: 'Notes', blocks: [{ type: 'secret' }] },
      { title: 'Broken' },
    ],
  });

  expect(
    seenBy(layout!, ({ type }) => type !== 'secret').tabs.map((tab) => [
      tab.id,
      tab.blocks.map(({ id }) => id),
    ]),
  ).toEqual([['tab-0', ['block-0-0']]]);
  expect(layoutOf(null)).toBeUndefined();
  expect(layoutOf({ tabs: 'many' })).toBeUndefined();
});
