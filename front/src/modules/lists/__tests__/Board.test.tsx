import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Change, type Find, scope } from 'scope';

import { Board } from '@/lists/Board';
import { cameFrom, cameOf, ListContext, useListOf } from '@/lists/useList';
import { viewOf } from '@/lists/view';
import { around, field, kind } from '@/records/__tests__/cell';
import { neighbours } from '@/records/neighbours';
import { see } from '@/records/seen';
import { PageFocusId } from '@/types/PageFocusId';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { DEFAULT_GLOBAL_HOTKEYS_CONFIG } from '@/ui/utilities/hotkey/constants/DefaultGlobalHotkeysConfig';

const choices = [{ is: 'open', words: 'Öppen' }, { is: 'won', words: 'Vunnen' }];
const deal = kind('deal', [field('name'), field('stage', { type: 'choice', choices }), field('place', { type: 'number' })]);
const view = viewOf({ id: 'v', name: 'All', looks: 'board', ask: { kind: 'deal', order: ['place'] }, columns: [{ field: 'name' }], groups: { by: 'stage' } });

const start = async () => {
  const looking = new Set<() => void>();
  const open = [{ id: 'a', name: 'Boats', stage: 'open', place: 1 }];
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    const look = () => void ask().then(hear);
    looking.add(look);
    look();
    return () => looking.delete(look);
  }) as unknown as typeof scope.watch);
  const asked = jest.spyOn(scope, 'act').mockImplementation((async (does: string, ask: Find) => ({
    answer: does === 'total' ? { groups: choices.map(({ is }) => ({ key: is, count: 1 })) } : { rests: [], rows: JSON.stringify(ask.where).includes('open') ? [...open] : [{ id: 'b', name: 'Nets', stage: 'won', place: 1 }] },
  })) as unknown as typeof scope.act);
  const changed = jest.spyOn(scope, 'change').mockImplementation((async (_: Change[]) => ({ id: 'the call', changes: [], later: [], answer: { touched: 1 } })) as unknown as typeof scope.change);
  const { store, World } = around([deal]);
  store.set(focusStackState.atom, [{ focusId: PageFocusId.RecordIndex, componentInstance: { componentType: FocusComponentType.PAGE, componentInstanceId: 'page' }, globalHotkeysConfig: DEFAULT_GLOBAL_HOTKEYS_CONFIG }]);
  const List = () => (
    <ListContext.Provider value={useListOf('place', deal, [view], view)}>
      <Board />
    </ListContext.Provider>
  );
  render(<List />, { wrapper: World });
  await screen.findByText('Boats');
  const card = (id: string) => document.querySelector(`[data-card="${id}"]`)!;
  const drop = async (id: string, lane: string) => {
    const dataTransfer = { types: [], setData: () => {}, getData: () => '' };
    fireEvent.dragStart(card(id), { dataTransfer });
    fireEvent.dragOver(document.querySelector(`[data-lane="${lane}"]`)!, { dataTransfer });
    await act(async () => void fireEvent.drop(document.querySelector(`[data-lane="${lane}"]`)!, { dataTransfer }));
  };
  /** A colleague makes a deal that comes to stand first. */
  const add = (id: string) => {
    open.unshift({ id, name: id, stage: 'open', place: 0 });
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
  await waitFor(() => expect(asked).toHaveBeenCalledWith('undo', { call: 'the call' }));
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
