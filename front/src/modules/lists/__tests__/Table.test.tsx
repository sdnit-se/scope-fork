import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore } from 'jotai';
import { type ReactNode } from 'react';
import { type Change, type Find, scope, type Total } from 'scope';

import { ROW } from '@/lists/styles';
import { Table } from '@/lists/Table';
import { led, ListContext, type Picks, picksIn, triedIn, useList, useListOf } from '@/lists/useList';
import { viewOf } from '@/lists/view';
import { around, field, kind } from '@/records/__tests__/cell';
import { PageFocusId } from '@/types/PageFocusId';
import { focusStackState } from '@/ui/utilities/focus/states/focusStackState';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { useGlobalHotkeysSequence } from '@/ui/utilities/hotkey/hooks/useGlobalHotkeysSequence';

const deal = kind('deal', [field('name'), field('stage'), field('owner'), field('made_at', { type: 'time', common: true })]);
const all = viewOf({ id: 'v', name: 'All', looks: 'table', ask: { kind: 'deal', order: ['name'] }, columns: [{ field: 'name', width: 200 }], groups: null });
const wide = viewOf({ ...all, id: 'wide', columns: ['name', 'stage', 'owner'].map((field) => ({ field })) });

/** A server with these records, which tells all who look when they are others. */
const serve = (names: string[], values = {}) => {
  let rows = names.map((name) => ({ id: `id-${name}`, name, ...values }));
  const looking = new Set<() => void>();
  const asked: Find[] = [];
  jest.spyOn(scope, 'act').mockImplementation((async (does: string, ask: Find) => {
    if (does === 'find') asked.push(ask);
    return { answer: does === 'total' ? { groups: [{ key: null, count: rows.length }] } : { rows: rows.slice(ask.skip ?? 0, (ask.skip ?? 0) + (ask.limit ?? 100)) } };
  }) as unknown as typeof scope.act);
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    const look = () => void ask().then(hear);
    looking.add(look);
    look();
    return () => looking.delete(look);
  }) as unknown as typeof scope.watch);
  const call = jest.spyOn(scope, 'call').mockResolvedValue({ id: 'call', changes: [], later: [], answers: [{ touched: 1 }] });
  return {
    asked,
    /** What has been sent to be changed, call by call. */
    changed: () => call.mock.calls.flatMap(([steps]) => steps.map((step) => (step.with as { changes: Change[] }).changes)),
    change: (next: string[]) => {
      rows = next.map((name) => ({ id: `id-${name}`, name }));
      return act(async () => looking.forEach((look) => look()));
    },
  };
};

const start = async (view = all, of = deal, beside: ReactNode = null, page = PageFocusId.RecordIndex) => {
  const { store, World } = around([of]);
  store.set(focusStackState.atom, [{ focusId: page, componentInstance: { componentType: FocusComponentType.PAGE, componentInstanceId: 'page' }, globalHotkeysConfig: { enableGlobalHotkeysWithModifiers: true, enableGlobalHotkeysConflictingWithKeyboard: true } }]);
  const List = () => (
    <ListContext.Provider value={useListOf('place', of, [view], view)}>
      <Table />
      {beside}
    </ListContext.Provider>
  );
  render(<List />, { wrapper: World });
  const first = await screen.findByText('deal 000');
  const box = first.closest('[data-row]')!.parentElement!.parentElement!;
  return {
    box,
    picked: { now: () => store.get(picksIn('place')), set: (picks: Picks) => store.set(picksIn('place'), picks) },
    goTo: (line: number) =>
      act(async () => {
        box.scrollTop = line * ROW;
        fireEvent.scroll(box);
      }),
  };
};
const names = (many: number) => Array.from({ length: many }, (_, n) => `deal ${String(n).padStart(3, '0')}`);

afterEach(() => jest.restoreAllMocks());

it('draws only the rows that show, and has the next hundred before somebody comes there', async () => {
  const { asked } = serve(names(350));
  const { goTo } = await start();
  expect(document.querySelectorAll('[data-row]').length).toBeLessThan(60);
  expect(asked.map(({ skip }) => skip)).toEqual([0]);
  await goTo(60);
  expect(asked.some(({ skip }) => skip === 100)).toBe(true);
  await goTo(120);
  expect(await screen.findByText('deal 125')).toBeVisible();
  expect(screen.queryByText('deal 000')).toBeNull();
});

it('keeps what somebody reads where it is when a colleague adds a row above, or takes one away', async () => {
  const { change } = serve(names(300));
  const { box, goTo } = await start();
  await goTo(50);
  await change(['a new one', ...names(300)]);
  await waitFor(() => expect(box.scrollTop).toBe(51 * ROW));
  fireEvent.scroll(box);
  await change(names(300).slice(2));
  await waitFor(() => expect(box.scrollTop).toBe(48 * ROW));
});

it('goes on below the first hundred when a figure stands below a column that is closed to whoever looks', async () => {
  serve(names(350));
  const answers = jest.mocked(scope.act).getMockImplementation()!;
  // The server refuses the whole question for one field that is not theirs, so no answer comes.
  jest.mocked(scope.act).mockImplementation((async (does: string, ask: Total) => {
    if ([...(ask.sum ?? []), ...(ask.figures ?? []).map(({ field }) => field)].includes('secret_sum')) return new Promise(() => {});
    return answers(does as never, ask as never);
  }) as unknown as typeof scope.act);
  const { goTo } = await start(viewOf({ ...all, id: 'closed', columns: [{ field: 'name', total: 'filled' }, { field: 'secret_sum', total: 'sum' }, { field: 'secret_sum', total: 'empty' }] }));
  await goTo(120);
  expect(await screen.findByText('deal 125')).toBeVisible();
});

it('goes from groups by a word to groups by a day', async () => {
  serve(names(3), { stage: 'won', closes: '2026-10-24' });
  const answers = jest.mocked(scope.act).getMockImplementation()!;
  jest.mocked(scope.act).mockImplementation((async (does: string, ask: Total) =>
    does === 'total' && ask.by ? { answer: { groups: [{ key: ask.by === 'stage' ? 'won' : '2026-10-01', count: 3 }] } } : answers(does as never, ask as never)) as unknown as typeof scope.act);
  const Turn = () => {
    const { set } = useList();
    return <button onClick={() => set({ groups: { by: 'closes', per: 'month' } })}>Turn</button>;
  };
  const dated = kind('deal', [field('name'), field('stage', { type: 'choice', choices: [{ is: 'won', words: 'Vunnen' }] }), field('closes', { type: 'date' })]);
  await start(viewOf({ ...all, id: 'turned', groups: { by: 'stage' } }), dated, <Turn />);
  await userEvent.click(screen.getByText('Turn'));
  expect(await screen.findByText('oktober 2026')).toBeVisible();
  expect(screen.getByText('deal 000')).toBeVisible();
});

it('looks for what somebody types under the name of a column, and turns the order with the arrow beside it', async () => {
  const { asked } = serve(names(3));
  await start();
  await userEvent.click(screen.getByTitle('name'));
  await userEvent.type(await screen.findByRole('searchbox'), 'boat');
  await waitFor(() => expect(asked.at(-1)?.where).toEqual({ field: 'name', has: 'boat' }));
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(screen.queryByRole('searchbox')).toBeNull());
  await userEvent.click(screen.getByLabelText('Sortera name fallande'));
  await waitFor(() => expect(asked.at(-1)).toMatchObject({ order: ['-name'], where: { field: 'name', has: 'boat' } }));
});

describe('the keyboard on a cell', () => {
  const FIELDS = [field('name'), field('phone', { type: 'phone', shown: { more: 'phones' } }), field('phones', { type: 'phones' }), field('stage', { type: 'choice', choices: [{ is: 'won', words: 'Vunnen' }, { is: 'lost', words: 'Förlorad' }] }), field('tags', { type: 'choices', choices: [{ is: 'customer', words: 'Kund' }, { is: 'broker', words: 'Mäklare' }] })];
  const some = viewOf({ ...all, id: 'cells', columns: ['name', 'phone', 'stage', 'tags'].map((field) => ({ field })) });
  const begin = async (column: string, beside?: ReactNode, page?: PageFocusId) => {
    const { changed, change } = serve(names(200), { phone: '+46701234567', phones: ['+4681234567'], stage: 'won' });
    const { box, goTo } = await start(some, kind('deal', FIELDS), beside, page);
    const cell = document.querySelector<HTMLElement>(`[data-row="id-deal 002"] [data-cell="${column}"]`)!;
    Object.defineProperty(box, 'clientHeight', { value: 600 });
    fireEvent.click(cell);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    await waitFor(() => expect(cell).toHaveAttribute('data-spot'));
    return { changed, change, goTo };
  };

  it('writes all letters, also those that lead to another page elsewhere', async () => {
    const elsewhere = jest.fn();
    const Shortcut = () => {
      useGlobalHotkeysSequence('g', 'o', elsewhere);
      return null;
    };
    await begin('name', <Shortcut />);
    await userEvent.keyboard('golf');
    expect(await screen.findByRole('textbox')).toHaveValue('golf');
    expect(elsewhere).not.toHaveBeenCalled();
  });

  it('opens with the accent on the letter that was typed after it', async () => {
    await begin('name');
    fireEvent.keyDown(document.body, { key: 'Dead', code: 'Equal' });
    fireEvent.keyDown(document.body, { key: 'e', code: 'KeyE' });
    expect(await screen.findByRole('textbox')).toHaveValue('é');
  });

  it('empties all that shows in the cell with Delete, and takes that back with Ctrl+Z', async () => {
    const { changed } = await begin('phone');
    await userEvent.keyboard('{Delete}');
    await waitFor(() => expect(changed()).toEqual([[expect.objectContaining({ set: { phone: null, phones: null } })]]));
    expect(await screen.findByText('phone tömdes')).toBeVisible();
    await userEvent.keyboard('{Control>}z{/Control}');
    expect(await screen.findByText('Ångrat')).toBeVisible();
  });

  it('keeps a name until another one is written, and what stands there when a space is pressed', async () => {
    const { changed } = await begin('name');
    await userEvent.keyboard('{Delete}');
    expect(await screen.findByRole('textbox')).toHaveValue('');
    await userEvent.keyboard('{Escape} ');
    expect(await screen.findByRole('textbox')).toHaveValue('deal 002');
    expect(changed()).toEqual([]);
  });

  it('goes back to a cell that somebody has scrolled away from, with all that they type', async () => {
    const { goTo } = await begin('name');
    await goTo(8);
    await userEvent.keyboard('golf');
    expect(await screen.findByDisplayValue('golf')).toHaveFocus();
  });

  it('has the box there for the next letter, also when the cell was scrolled away', async () => {
    const { changed, goTo } = await begin('name');
    await goTo(8);
    fireEvent.keyDown(document.body, { key: 'N', code: 'KeyN' });
    expect(screen.getByRole('textbox')).toHaveFocus();
    fireEvent.pointerDown(document.querySelector('[data-row="id-deal 005"] [data-cell="name"]')!);
    await userEvent.click(document.querySelector('[data-row="id-deal 005"] [data-cell="name"]')!);
    expect(await screen.findByDisplayValue('deal 005')).toHaveFocus();
    expect(changed()).toEqual([[expect.objectContaining({ id: 'id-deal 002', set: { name: 'N' } })]]);
  });

  it('changes nothing that somebody has scrolled away from', async () => {
    const { changed, goTo } = await begin('stage');
    await goTo(8);
    await userEvent.keyboard('{Delete}');
    expect(changed()).toEqual([]);
    await userEvent.keyboard('{Delete}');
    await waitFor(() => expect(changed()).toHaveLength(1));
  });

  it('changes a row at the upper edge that the browser has scrolled a little too far', async () => {
    const { changed, goTo } = await begin('stage');
    await goTo(2 + 0.4 / ROW);
    await userEvent.keyboard('{Delete}');
    await waitFor(() => expect(changed()).toHaveLength(1));
  });

  it('goes on from the row after Escape, also in a list on a dashboard, until somebody presses beside it', async () => {
    const elsewhere = jest.fn();
    const Shortcut = () => {
      useGlobalHotkeysSequence('g', 'o', elsewhere);
      return <p>beside</p>;
    };
    await begin('name', <Shortcut />, PageFocusId.RecordShowPage);
    const at = () => document.querySelector('[data-spot]')?.closest('[data-row]')?.getAttribute('data-row');
    await userEvent.keyboard('{Escape}{ArrowDown}');
    expect(at()).toBe('id-deal 003');
    // Only two letters that stand alone are a way to another page.
    await new Promise((then) => setTimeout(then, 350));
    await userEvent.keyboard('go');
    await waitFor(() => expect(elsewhere).toHaveBeenCalled());
    await userEvent.keyboard('{Enter}{ArrowDown}');
    expect(document.querySelector('[data-cell][data-spot]')?.closest('[data-row]')).toHaveAttribute('data-row', 'id-deal 004');
    await userEvent.click(screen.getByText('beside'));
    expect(at()).toBeUndefined();
  });

  it.each(['the page', 'the empty part below the rows'])('leaves the cell with the box when somebody presses %s once', async (where) => {
    const { changed } = await begin('stage', <p>beside</p>);
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('searchbox');
    await userEvent.click(where === 'the page' ? screen.getByText('beside') : document.querySelector('[data-row]')!.parentElement!);
    await waitFor(() => expect(screen.queryByRole('searchbox')).toBeNull());
    await userEvent.keyboard('{Delete}');
    expect(document.querySelector('[data-spot]')).toBeNull();
    expect(changed()).toEqual([]);
  });

  it('stays on the cell when somebody picks with the mouse what is to stand there', async () => {
    const { changed } = await begin('stage');
    await userEvent.keyboard('{Enter}');
    await userEvent.click(await screen.findByText('Förlorad'));
    await waitFor(() => expect(changed().flat()).toMatchObject([{ id: 'id-deal 002', set: { stage: 'lost' } }]));
    expect(document.querySelector('[data-cell][data-spot]')?.closest('[data-row]')).toHaveAttribute('data-row', 'id-deal 002');
  });

  it('goes on in the cell that is pressed next, and saves the one before', async () => {
    const { changed } = await begin('name');
    await userEvent.keyboard('New');
    await userEvent.click(document.querySelector('[data-row="id-deal 005"] [data-cell="name"]')!);
    expect(await screen.findByDisplayValue('deal 005')).toHaveFocus();
    expect(changed()).toEqual([[expect.objectContaining({ id: 'id-deal 002', set: { name: 'New' } })]]);
    expect(document.querySelector('[data-cell][data-spot]')!.closest('[data-row]')).toHaveAttribute('data-row', 'id-deal 005');
  });

  it('goes to a cell also when somebody holds the mouse down there for long', async () => {
    await begin('name');
    await userEvent.keyboard('New');
    const target = document.querySelector('[data-row="id-deal 005"] [data-cell="name"]')!;
    await userEvent.pointer({ keys: '[MouseLeft>]', target });
    const late = performance.now() + 5_000;
    const clock = jest.spyOn(performance, 'now').mockImplementation(() => late);
    fireEvent.mouseUp(target);
    fireEvent.click(target);
    clock.mockRestore();
    expect(await screen.findByDisplayValue('deal 005')).toHaveFocus();
  });

  it.each(['Control', 'Shift', 'x'])('goes to a cell also when %s goes down before the button is up', async (key) => {
    const { changed } = await begin('name');
    const user = userEvent.setup();
    await user.keyboard('New');
    const target = document.querySelector('[data-row="id-deal 005"] [data-cell="name"]')!;
    await user.pointer({ keys: '[MouseLeft>]', target });
    fireEvent.keyDown(document.body, { key });
    await user.pointer({ keys: '[/MouseLeft]', target });
    expect(await screen.findByDisplayValue('deal 005')).toHaveFocus();
    expect(changed()).toEqual([[expect.objectContaining({ id: 'id-deal 002', set: { name: 'New' } })]]);
  });

  it('stays in the box after a press on another cell that has become no click', async () => {
    await begin('name');
    await userEvent.keyboard('New');
    fireEvent.pointerDown(document.querySelector('[data-row="id-deal 005"] [data-cell="name"]')!);
    fireEvent.pointerUp(document.body);
    await act(async () => void (await new Promise((then) => setTimeout(then))));
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    expect(document.querySelector('[data-cell][data-spot]')!.closest('[data-row]')).toHaveAttribute('data-row', 'id-deal 002');
  });

  it('goes on below the row that was written in, wherever that stands by then', async () => {
    const { change } = await begin('name');
    await userEvent.keyboard('New');
    await change(['a new one', ...names(200)]);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('[data-cell][data-spot]')?.closest('[data-row]')).toHaveAttribute('data-row', 'id-deal 003'));
  });

  it('goes on below after a choice too, so that the next one is not written over the first', async () => {
    const { changed } = await begin('stage');
    await userEvent.keyboard('För{Enter}');
    await waitFor(() => expect(document.querySelector('[data-cell][data-spot]')?.closest('[data-row]')).toHaveAttribute('data-row', 'id-deal 003'));
    await userEvent.keyboard('För{Enter}');
    await waitFor(() => expect(changed().flat()).toMatchObject(['id-deal 002', 'id-deal 003'].map((id) => ({ id, set: { stage: 'lost' } }))));
  });

  it('stays on the cell when a list of several is left with Escape after Enter has ticked something', async () => {
    const { changed } = await begin('tags');
    await userEvent.keyboard('Kun');
    await waitFor(() => expect(screen.getByRole('searchbox')).toHaveValue('Kun'));
    await userEvent.keyboard('{Enter}{Escape}');
    await waitFor(() => expect(changed().flat()).toMatchObject([{ id: 'id-deal 002', set: { tags: ['customer'] } }]));
    expect(document.querySelector('[data-cell][data-spot]')?.closest('[data-row]')).toHaveAttribute('data-row', 'id-deal 002');
  });

  it('copies what stands there, and opens with what is pasted', async () => {
    await begin('stage');
    const copied = jest.fn(async () => {});
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: copied }, configurable: true });
    await userEvent.keyboard('{Control>}c{/Control}');
    expect(copied).toHaveBeenCalledWith('Vunnen');
    await userEvent.paste('Vun');
    expect(await screen.findByRole('searchbox')).toHaveValue('Vun');
  });
});

it.each([
  ['stage', 'owner', ['name', 'owner', 'stage']],
  ['owner', 'stage', ['name', 'owner', 'stage']],
])('puts the column %s where it is dropped, on %s, also when that is the last place', async (dragged, on, after) => {
  serve(names(1));
  await start(wide);
  const head = (name: string) => screen.getByTitle(name).parentElement!;
  const dataTransfer = {};
  fireEvent.dragStart(head(dragged), { dataTransfer });
  fireEvent.dragOver(head(on), { dataTransfer });
  fireEvent.drop(head(on), { dataTransfer });
  expect(['name', 'owner', 'stage'].toSorted((a, b) => (head(a).compareDocumentPosition(head(b)) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))).toEqual(after);
});

it('picks all between two that are far apart, and not only those that it still has', async () => {
  serve(names(5000));
  const { goTo, picked } = await start();
  const press = (name: string, shiftKey = false) => fireEvent.click(screen.getByText(name).closest('[data-row]')!.querySelector('[data-check]')!, { shiftKey });
  act(() => picked.set({ all: false, ids: [], open: true }));
  press('deal 003');
  await goTo(4500);
  await screen.findByText('deal 4505');
  press('deal 4505', true);
  await waitFor(() => expect(picked.now().ids).toHaveLength(4503));
  expect(new Set(picked.now().ids).size).toBe(4503);
});

describe('what somebody makes of a view that is everybody’s', () => {
  const NAME = 'main-deal:v';
  const kept = () => JSON.parse(localStorage.getItem(`list::${NAME}`) ?? 'null');

  it('stays in this browser, but for the words and the trash', () => {
    const store = createStore();
    store.set(triedIn(NAME), { order: ['-name'], words: 'boat', trashed: true });
    expect(store.get(triedIn(NAME))).toEqual({ order: ['-name'], words: 'boat', trashed: true });
    expect(kept()).toEqual({ order: ['-name'] });
    store.set(triedIn(NAME), {});
    expect(kept()).toBeNull();
  });

  describe('and that a link leads to', () => {
    const [mine, theirs] = [{ field: 'owner', is: 'me' }, { field: 'company', is: 'c1' }];
    const staged = kind('deal', [field('name'), field('stage', { type: 'choice', choices: ['open', 'won', 'lost'].map((is) => ({ is, words: is })) })]);
    const board = viewOf({ ...all, id: 'board', looks: 'board', groups: { by: 'stage', shown: ['open', 'won'] }, owner: null });
    const begin = (view = board) => {
      localStorage.clear();
      const { store, World } = around([staged, kind('view', [field('name')])]);
      const { result } = renderHook(() => useListOf('main-deal', staged, [view], view), { wrapper: World });
      act(() => result.current.tryOut({ where: mine, words: 'boat', trashed: true }));
      act(() => store.set(triedIn('main-deal:board'), (was) => led(was, { where: theirs }, view.groups)));
      return { now: () => result.current, stored: () => JSON.parse(localStorage.getItem('list::main-deal:board') ?? 'null') };
    };
    const columns = [{ field: 'name', width: 300 }];

    it('shows all that the link asks for, and nothing else', () => {
      const { now, stored } = begin();
      expect(now()).toMatchObject({ where: theirs, words: '', trashed: false });
      expect(now().view.groups).toEqual({ by: 'stage', shown: undefined });
      expect(stored()).toEqual({ where: mine });
    });

    it('is asked and grouped another way for that once, and keeps the columns that somebody arranges', () => {
      const { now, stored } = begin();
      act(() => now().set({ columns }));
      act(() => now().set({ groups: { by: 'stage', shown: ['won', 'lost'] } }));
      act(() => now().tryOut({ where: null, order: ['name'] }));
      expect(now()).toMatchObject({ order: ['name'], view: { columns, groups: { shown: ['won', 'lost'] } } });
      expect(stored()).toEqual({ where: mine, columns });
      act(() => now().unask());
      expect(now().view).toMatchObject({ ask: { where: mine }, columns, groups: { shown: ['open', 'won'] } });
      expect(stored()).toEqual({ where: mine, columns });
      act(() => now().unask());
      expect(now().view).toMatchObject({ ask: { where: undefined }, columns });
    });

    it('does not group a view of one’s own anew for good', async () => {
      const call = jest.spyOn(scope, 'call').mockResolvedValue({ id: 'call', changes: [], later: [], answers: [{ touched: 1 }] });
      const { now } = begin(viewOf({ ...board, owner: { id: 'm', name: 'Me' } }));
      act(() => now().set({ groups: { by: 'stage', shown: ['lost'] } }));
      expect(call).not.toHaveBeenCalled();
      expect(now().view.groups?.shown).toEqual(['lost']);
      act(() => now().unask());
      expect(now().view.groups?.shown).toEqual(['open', 'won']);
      act(() => now().set({ groups: { by: 'stage', shown: ['lost'] } }));
      await waitFor(() => expect(call).toHaveBeenCalledTimes(1));
    });
  });
});

it('looks among all when nothing of one’s own fits, for as long as somebody looks for something', async () => {
  const mine = { field: 'owner', is: 'me' };
  const view = viewOf({ id: 'mine', name: 'Mine', looks: 'table', ask: { kind: 'deal', where: mine }, columns: [], groups: null });
  const { World } = around([deal]);
  const { result } = renderHook(() => useListOf('main-deal', deal, [view], view), { wrapper: World });
  const now = () => [result.current.where, result.current.wider];
  expect(now()).toEqual([mine, undefined]);
  act(() => result.current.tryOut({ words: 'boat' }));
  expect(now()).toEqual([{ all: [mine, { words: 'boat' }] }, { words: 'boat' }]);
  act(() => result.current.tryOut({ wide: true }));
  expect(now()).toEqual([{ words: 'boat' }, undefined]);
  act(() => result.current.tryOut({ words: '' }));
  act(() => result.current.tryOut({ words: 'boat' }));
  expect(now()).toEqual([{ all: [mine, { words: 'boat' }] }, { words: 'boat' }]);
  act(() => result.current.tryOut({ wide: true }));
  // What is tested meanwhile comes beside the view's own.
  act(() => result.current.tryOut({ where: { field: 'name', has: 'x' } }));
  expect(now()[0]).toEqual({ all: [{ field: 'name', has: 'x' }, { words: 'boat' }] });
  act(() => result.current.reset());
  expect(now()).toEqual([mine, undefined]);
});
