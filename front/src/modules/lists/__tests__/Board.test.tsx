import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type Change, type Find, scope } from 'scope';

import { Board } from '@/lists/Board';
import { ListContext, useListOf } from '@/lists/useList';
import { viewOf } from '@/lists/view';
import { around, field, kind } from '@/records/__tests__/cell';
import { PageFocusId } from '@/types/PageFocusId';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { DEFAULT_GLOBAL_HOTKEYS_CONFIG } from '@/ui/utilities/hotkey/constants/DefaultGlobalHotkeysConfig';

const choices = [{ is: 'open', words: 'Öppen' }, { is: 'won', words: 'Vunnen' }];
const deal = kind('deal', [field('name'), field('stage', { type: 'choice', choices }), field('place', { type: 'number' })]);
const view = viewOf({ id: 'v', name: 'All', looks: 'board', ask: { kind: 'deal', order: ['place'] }, columns: [{ field: 'name' }], groups: { by: 'stage' } });

const start = async () => {
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    void ask().then(hear);
    return () => {};
  }) as unknown as typeof scope.watch);
  const asked = jest.spyOn(scope, 'act').mockImplementation((async (does: string, ask: Find) => ({
    answer: does === 'total' ? { groups: choices.map(({ is }) => ({ key: is, count: 1 })) } : { rests: [], rows: JSON.stringify(ask.where).includes('open') ? [{ id: 'a', name: 'Boats', stage: 'open', place: 1 }] : [{ id: 'b', name: 'Nets', stage: 'won', place: 1 }] },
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
  return { asked, changed, drop };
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

it('counts and picks only what stands in a column that shows', () => {
  const { World } = around([deal]);
  const whereOf = (shown?: (string | null)[]) => {
    const one = { ...view, id: `v ${shown}`, ask: { kind: 'deal', where: { field: 'name', has: 'Boat' } }, groups: { by: 'stage', shown } };
    return renderHook(() => useListOf('place', deal, [one], one), { wrapper: World }).result.current.where;
  };
  expect(whereOf()).toEqual({ field: 'name', has: 'Boat' });
  expect(whereOf(['open'])).toEqual({ all: [{ field: 'name', has: 'Boat' }, { field: 'stage', is: ['open'] }] });
  expect(whereOf(['won', null, 'open'])).toEqual({ all: [{ field: 'name', has: 'Boat' }, { any: [{ field: 'stage', is: ['open', 'won'] }, { field: 'stage', empty: true }] }] });
});
