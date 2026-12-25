import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Change, type Find, scope, type Step } from 'scope';

import { Table } from '@/lists/Table';
import { ListContext, useListOf } from '@/lists/useList';
import { viewOf } from '@/lists/view';
import { around, field, kind } from '@/records/__tests__/cell';
import { PageFocusId } from '@/types/PageFocusId';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';

const deal = kind('deal', [field('name'), field('company', { type: 'link', links: 'company' })]);
const company = kind('company', [field('name')]);
const view = viewOf({ id: 'v', name: 'All', looks: 'table', ask: { kind: 'deal', order: ['name'] }, columns: [{ field: 'name' }, { field: 'company' }], groups: null });

afterEach(() => jest.restoreAllMocks());

/** A list of deals, where the answer to a search comes when `take` lets it. What is saved stands in `stored`. */
const start = async (take: () => Promise<void>) => {
  let rows = ['a', 'b', 'c', 'd'].map((name) => ({ id: name, name, company: null }));
  const looking = new Set<() => void>();
  jest.spyOn(scope, 'act').mockImplementation((async (does: string) => ({ answer: does === 'total' ? { groups: [{ key: null, count: rows.length }] } : { rows } })) as unknown as typeof scope.act);
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    const look = () => void ask().then(hear);
    looking.add(look);
    look();
    return () => looking.delete(look);
  }) as unknown as typeof scope.watch);
  const stored: Record<string, unknown> = {};
  jest.spyOn(scope, 'call').mockImplementation((async (steps: Step[]) => {
    const [step] = steps;
    if (step.do === 'change') for (const { id, set } of (step.with as { changes: Change[] }).changes) stored[id ?? ''] = (set as { company?: unknown }).company;
    else if (step.do === 'search') await take();
    const found = (words: unknown) => [{ id: `the company ${String(words)}`, kind: 'company', name: `${String(words)} AB` }];
    return { answers: steps.map((one) => (one.do === 'search' ? { hits: found((one.with as { words: string }).words) } : one.do === 'find' ? { rows: (one.with as Find).where ? [] : found('last') } : { touched: 1 })) };
  }) as unknown as typeof scope.call);
  const { store, World } = around([deal, company]);
  store.set(focusStackState.atom, [{ focusId: PageFocusId.RecordIndex, componentInstance: { componentType: FocusComponentType.PAGE, componentInstanceId: 'page' }, globalHotkeysConfig: { enableGlobalHotkeysWithModifiers: true, enableGlobalHotkeysConflictingWithKeyboard: true } }]);
  const List = () => (
    <ListContext.Provider value={useListOf('place', deal, [view], view)}>
      <Table />
    </ListContext.Provider>
  );
  render(<List />, { wrapper: World });
  await screen.findByText('a');
  fireEvent.click(document.querySelector('[data-row="a"] [data-cell="company"]')!);

  return {
    stored,
    /** A colleague makes one that comes to stand just below this one. */
    addBelow: (name: string) => {
      rows = rows.flatMap((row) => (row.name === name ? [row, { id: `below ${name}`, name: `${name} new`, company: null }] : [row]));
      return act(async () => looking.forEach((look) => look()));
    },
  };
};

it('writes each company in the row that stood below when Enter was pressed, while others add rows there and the answers take their time', async () => {
  const answers: (() => void)[] = [];
  const { stored, addBelow } = await start(() => new Promise((then) => void answers.push(then)));
  for (const [n, words] of ['one', 'two', 'three'].entries()) {
    await waitFor(() => expect(answers).toHaveLength(n));
    await userEvent.keyboard(`${words}{Enter}`);
    await addBelow('abc'[n]);
    await waitFor(() => expect(answers).toHaveLength(n + 1));
    await act(async () => answers[n]());
    await waitFor(() => expect(Object.keys(stored)).toHaveLength(n + 1));
  }
  expect(stored).toEqual({ a: 'the company one', b: 'the company two', c: 'the company three' });
});

it.each([0, 20, 45, 60, 90, 150, 400])('writes all that is typed ahead where it belongs, when each answer takes %i ms', async (ms) => {
  const { stored, addBelow } = await start(() => new Promise((then) => setTimeout(then, ms)));
  const user = userEvent.setup({ delay: 9 });
  await user.keyboard('one{Enter}two{Enter}');
  await addBelow('b');
  // The third is left as it is.
  await user.keyboard('{ArrowDown}four{Enter}');
  await waitFor(() => expect(Object.keys(stored)).toHaveLength(3));
  expect(stored).toEqual({ a: 'the company one', b: 'the company two', d: 'the company four' });
});
