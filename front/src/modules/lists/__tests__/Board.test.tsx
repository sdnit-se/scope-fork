import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { flushSync } from 'react-dom';
import { type Change, drawsWith, type Find, scope } from 'scope';

import { Board } from '@/lists/Board';
import { Calendar } from '@/lists/Calendar';
import { cameFrom, cameOf, ListContext, useListOf } from '@/lists/useList';
import { viewOf } from '@/lists/view';
import { around, field, kind } from '@/records/__tests__/cell';
import { neighbours } from '@/records/neighbours';
import { see } from '@/records/seen';
import { PageFocusId } from '@/types/PageFocusId';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { DEFAULT_GLOBAL_HOTKEYS_CONFIG } from '@/ui/utilities/hotkey/constants/DefaultGlobalHotkeysConfig';

const mockBegun = jest.fn();
jest.mock('@/lists/useNew', () => ({ useNew: () => mockBegun }));
const opened = jest.fn();
jest.mock('@/records/useOpen', () => ({ useOpen: () => opened }));

const choices = [{ is: 'open', words: 'Öppen' }, { is: 'won', words: 'Vunnen' }];
const deal = kind('deal', [field('name'), field('stage', { type: 'choice', choices }), field('place', { type: 'number' })]);
const view = viewOf({ id: 'v', name: 'All', looks: 'board', ask: { kind: 'deal', order: ['place'] }, columns: [{ field: 'name' }], groups: { by: 'stage' } });

const start = async (of = deal, shown = view, groups = choices.map(({ is }) => ({ key: is, count: 1 })), rowsIn = (where: string): object[] => (where.includes('open') ? [{ id: 'a', name: 'Boats', stage: 'open', place: 1 }] : [{ id: 'b', name: 'Nets', stage: 'won', place: 1 }])) => {
  const looking = new Set<() => void>();
  const above: object[] = [];
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    const look = () => void ask().then(hear);
    looking.add(look);
    look();
    return () => looking.delete(look);
  }) as unknown as typeof scope.watch);
  const asked = jest.spyOn(scope, 'act').mockImplementation((async (does: string, ask: Find) => ({
    answer: does === 'total' ? { groups } : { rests: [], rows: [...(JSON.stringify(ask.where).includes('open') ? above : []), ...rowsIn(JSON.stringify(ask.where))] },
  })) as unknown as typeof scope.act);
  const changed = jest.spyOn(scope, 'change').mockImplementation((async (_: Change[]) => ({ id: `call ${changed.mock.calls.length}`, changes: [], later: [], answer: { touched: 1 } })) as unknown as typeof scope.change);
  const { store, World } = around([of]);
  store.set(focusStackState.atom, [{ focusId: PageFocusId.RecordIndex, componentInstance: { componentType: FocusComponentType.PAGE, componentInstanceId: 'page' }, globalHotkeysConfig: DEFAULT_GLOBAL_HOTKEYS_CONFIG }]);
  const List = () => (
    <ListContext.Provider value={useListOf('place', of, [shown], shown)}>
      {shown.looks === 'calendar' ? <Calendar /> : <Board />}
    </ListContext.Provider>
  );
  render(<List />, { wrapper: World });
  await screen.findByText('Boats');
  const card = (id: string) => document.querySelector(`[data-card="${id}"]`)!;
  const drop = async (id: string, to: string) => {
    const dataTransfer = { types: [], setData: () => {}, getData: () => '' };
    fireEvent.dragStart(card(id), { dataTransfer });
    const place = document.querySelector(`[data-lane="${to}"], [data-day="${to}"]`)!;
    fireEvent.dragOver(place, { dataTransfer });
    await act(async () => void fireEvent.drop(place, { dataTransfer }));
  };
  /** A colleague makes a deal that comes to stand first. */
  const add = (id: string) => {
    above.unshift({ id, name: id, stage: 'open', place: 0 });
    return act(async () => looking.forEach((look) => look()));
  };
  return { asked, changed, card, drop, add };
};

afterEach(() => jest.restoreAllMocks());

it('takes back the last card that was moved with Ctrl+Z, and leaves alone one that is let go where it was', async () => {
  const { asked, changed, drop } = await start();
  await drop('a', 'open');
  expect(changed).not.toHaveBeenCalled();
  await drop('a', 'won');
  expect(changed.mock.calls[0][0]).toEqual([expect.objectContaining({ id: 'a', set: expect.objectContaining({ stage: 'won' }), from: { stage: 'open' } })]);
  await userEvent.keyboard('{Control>}z{/Control}');
  await waitFor(() => expect(asked).toHaveBeenCalledWith('undo', { call: 'call 1' }));
});

it.each(['board', 'calendar'])('takes back one move and not two when Ctrl+Z is held a moment too long, on a %s', async (looks) => {
  const month = new Date().toISOString().slice(0, 7);
  const [first, second, third] = [`${month}-01`, `${month}-02`, `${month}-03`];
  const dated = kind('deal', [field('name'), field('closes', { type: 'date' })]);
  const byDay = viewOf({ ...view, id: looks, looks, groups: { by: 'closes', per: looks === 'board' ? 'day' : 'month' } });
  const { asked, drop } = await start(dated, byDay, [first, second, third].map((key) => ({ key, count: 1 })), (where) => (where.includes(`"from":"${second}"`) || where.includes(`"from":"${third}"`) ? [] : [{ id: 'a', name: 'Boats', closes: first }]));
  await drop('a', second);
  await drop('a', third);
  await userEvent.keyboard('{Control>}{z>3/}{/Control}');
  await waitFor(() => expect(asked).toHaveBeenCalledWith('undo', { call: 'call 2' }));
  expect(asked).not.toHaveBeenCalledWith('undo', { call: 'call 1' });
});

it('is dragged by a name on it too, and opens that with a click', async () => {
  const linked = kind('deal', [field('name'), field('stage', { type: 'choice', choices }), field('company', { type: 'link', links: 'company' })]);
  const view = viewOf({ id: 'linked', name: 'All', looks: 'board', ask: { kind: 'deal' }, columns: [{ field: 'name' }, { field: 'company' }], groups: { by: 'stage' } });
  await start(linked, view, undefined, (where) => (where.includes('open') ? [{ id: 'a', name: 'Boats', stage: 'open', company: { id: 'c1', name: 'Nordkraft' } }] : []));
  const name = screen.getByText('Nordkraft');
  fireEvent.mouseDown(name);
  expect(opened).not.toHaveBeenCalled();
  fireEvent.click(name, { detail: 1 });
  expect(opened.mock.calls).toEqual([['company', 'c1']]);
});

it('goes from one date to another in a calendar, also while the records of the one before still stand there', async () => {
  const month = new Date().toISOString().slice(0, 7);
  const dated = kind('deal', [field('name'), field('closes', { type: 'date' }), field('made_at', { type: 'time', common: true })]);
  const byDay = viewOf({ ...view, id: 'dates', looks: 'calendar', groups: { by: 'closes', per: 'month' } });
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    void ask().then(hear);
    return () => {};
  }) as unknown as typeof scope.watch);
  jest.spyOn(scope, 'act').mockImplementation((async (_: string, { where }: Find) => ({
    answer: { groups: [], rests: [], rows: JSON.stringify(where).includes('made_at') ? [{ id: 'a', name: 'Nets', made_at: `${month}-12T09:00:00Z` }] : [{ id: 'a', name: 'Boats', closes: `${month}-11` }] },
  })) as unknown as typeof scope.act);
  const { World } = around([dated]);
  const Turned = () => {
    const list = useListOf('place', dated, [byDay], byDay);
    return (
      <ListContext.Provider value={list}>
        <button onClick={() => list.tryOut({ groups: { by: 'made_at', per: 'month' } })}>Made</button>
        <Calendar />
      </ListContext.Provider>
    );
  };
  render(<Turned />, { wrapper: World });
  await waitFor(() => expect(document.querySelector(`[data-day="${month}-11"] [data-card="a"]`)).not.toBeNull());
  await userEvent.click(screen.getByText('Made'));
  await waitFor(() => expect(document.querySelector(`[data-day="${month}-12"] [data-card="a"]`)).not.toBeNull());
});

it('keeps the hour of what is dragged to another day', async () => {
  const task = kind('task', [field('name'), field('due', { type: 'time' })]);
  const byDay = viewOf({ ...view, id: 'days', ask: { kind: 'task' }, groups: { by: 'due', per: 'day' } });
  const rowsIn = (where: string) => (where.includes('"from":"2026-10-24"') ? [{ id: 'a', name: 'Boats', due: '2026-10-24T12:00:00+00:00' }] : [{ id: 'b', name: 'Nets', due: '2026-10-26T08:00:00+00:00' }]);
  const { changed, drop } = await start(task, byDay, ['2026-10-24', '2026-10-26'].map((key) => ({ key, count: 1 })), rowsIn);
  await drop('a', '2026-10-26');
  expect(changed.mock.calls[0][0]).toEqual([{ kind: 'task', id: 'a', set: { due: '2026-10-26T12:00:00Z' }, from: { due: '2026-10-24T12:00:00+00:00' } }]);
});

it.each([
  ['open', 'won', 'after', ['won', 'open']],
  ['won', 'open', 'before', ['won', 'open']],
])('puts the column %s on the side of %s where the line stands', async (carried, on, side, after) => {
  await start();
  const lane = (key: string) => document.querySelector(`[data-lane="${key}"]`)!;
  const dataTransfer = {};
  fireEvent.dragStart(lane(carried).querySelector('header')!, { dataTransfer });
  fireEvent.dragOver(lane(carried), { dataTransfer });
  expect(lane(carried)).not.toHaveAttribute('data-over');
  fireEvent.dragOver(lane(on), { dataTransfer });
  expect(lane(on)).toHaveAttribute('data-over', side);
  fireEvent.drop(lane(on), { dataTransfer });
  expect([...document.querySelectorAll<HTMLElement>('[data-lane]')].map(({ dataset }) => dataset.lane).slice(0, 2)).toEqual(after);
});

/** The list of a board on which somebody has chosen which columns show. */
const listOf = (shown?: (string | null)[]) => {
  const { store, World } = around([deal]);
  const one = { ...view, id: `v ${shown}`, ask: { kind: 'deal', where: { field: 'name', has: 'Boat' }, order: ['place'] }, groups: { by: 'stage', shown } };
  return { store, list: renderHook(() => useListOf('place', deal, [one], one), { wrapper: World }).result.current };
};

it('has its cards stand where they are for whoever drags one, until it is let go', async () => {
  const { card, add } = await start();
  const there = () => [...document.querySelectorAll<HTMLElement>('[data-lane="open"] [data-card]')].map(({ dataset }) => dataset.card);
  fireEvent.pointerDown(card('a'));
  fireEvent.dragStart(card('a'), { dataTransfer: { setData: () => {} } });
  fireEvent.pointerCancel(card('a'));
  await add('new');
  expect(there()).toEqual(['a']);
  fireEvent.dragEnd(card('a'));
  await waitFor(() => expect(there()).toEqual(['new', 'a']));
});

it('draws a new card with all that is on it at once, so that those below move once', async () => {
  const { add } = await start();
  const drawn: (string | null | undefined)[] = [];
  const watch = new MutationObserver(() => drawn.push(document.querySelector('[data-card="new"]')?.textContent));
  watch.observe(document.body, { subtree: true, childList: true, characterData: true });
  drawsWith(flushSync);
  await add('new');
  drawsWith((does) => does());
  watch.disconnect();
  expect(drawn.filter((text) => text !== undefined)[0]).toContain('new');
});

it('lets go of a card that was dropped only when nobody has the next one in their hand', async () => {
  const { card, drop } = await start();
  const laneOf = (id: string) => card(id).closest<HTMLElement>('[data-lane]')?.dataset.lane;
  await drop('a', 'won');
  expect(laneOf('a')).toBe('won');
  fireEvent.pointerDown(card('b'));
  await act(async () => void (await new Promise((then) => setTimeout(then, 500))));
  // The server here has it where it was, as a slow one has for a while.
  expect(laneOf('a')).toBe('won');
  fireEvent.click(card('b'));
  await waitFor(() => expect(laneOf('a')).toBe('open'));
});

it('counts and picks only what stands in a column that shows', () => {
  const whereOf = (shown?: (string | null)[]) => listOf(shown).list.where;
  expect(whereOf()).toEqual({ field: 'name', has: 'Boat' });
  expect(whereOf(['open'])).toEqual({ all: [{ field: 'name', has: 'Boat' }, { field: 'stage', is: ['open'] }] });
  expect(whereOf(['won', null, 'open'])).toEqual({ all: [{ field: 'name', has: 'Boat' }, { any: [{ field: 'stage', is: ['open', 'won'] }, { field: 'stage', empty: true }] }] });
});

it('asks nothing of a choice that has been taken away since somebody chose the columns', () => {
  const { list } = listOf(['open', 'gone', null]);
  expect(list.view.groups?.shown).toEqual(['open', null]);
  expect(JSON.stringify(list.where)).not.toContain('gone');
  expect(list.isOther).toBe(false);
  // The only one that showed is gone, or the server has taken it out of the view already.
  for (const shown of [['gone'], []]) expect(listOf(shown).list).toMatchObject({ view: { groups: { shown: undefined } }, where: { field: 'name', has: 'Boat' } });
});

it('goes on to the next record from one that has come to stand in a hidden column', async () => {
  const { store, list } = listOf(['open']);
  store.set(cameFrom('deal'), cameOf(list));
  see(store, 'deal', [{ id: 'b', stage: 'won' }]);
  const act = jest.spyOn(scope, 'act').mockResolvedValue({ answer: {} } as never);
  await neighbours(store, 'deal', 'b');
  expect(act).toHaveBeenCalledWith('beside', { id: 'b', list: expect.objectContaining({ where: { all: [{ field: 'name', has: 'Boat' }, { field: 'stage', is: 'won' }] } }) });
});

it('makes a card below those of a column, and says in grey what is empty on one', async () => {
  const owned = kind('deal', [...deal.fields, field('owner')]);
  await start(owned, viewOf({ ...view, id: 'owned', columns: [{ field: 'name' }, { field: 'owner' }] }));
  const lane = within(document.querySelector<HTMLElement>('[data-lane="won"]')!);
  expect(await lane.findByText('owner')).toBeVisible();
  await userEvent.click(lane.getByText('Ny'));
  expect(mockBegun).toHaveBeenCalledWith(owned, { field: 'stage', is: 'won' }, {});
});
