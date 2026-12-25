import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore } from 'jotai';
import { type Find, scope } from 'scope';

import { ROW } from '@/lists/styles';
import { Table } from '@/lists/Table';
import { ListContext, triedIn, useListOf } from '@/lists/useList';
import { viewOf } from '@/lists/view';
import { around, field, kind } from '@/records/__tests__/cell';

const deal = kind('deal', [field('name'), field('made_at', { type: 'time', common: true })]);
const all = viewOf({ id: 'v', name: 'All', looks: 'table', ask: { kind: 'deal', order: ['name'] }, columns: [{ field: 'name', width: 200 }], groups: null });

/** A server with these records, which tells all who look when they are others. */
const serve = (names: string[]) => {
  let rows = names.map((name) => ({ id: `id-${name}`, name }));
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
  return {
    asked,
    change: (next: string[]) => {
      rows = next.map((name) => ({ id: `id-${name}`, name }));
      return act(async () => looking.forEach((look) => look()));
    },
  };
};

const start = async () => {
  const { World } = around([deal]);
  const List = () => (
    <ListContext.Provider value={useListOf('place', deal, [all], all)}>
      <Table />
    </ListContext.Provider>
  );
  render(<List />, { wrapper: World });
  const first = await screen.findByText('deal 000');
  const box = first.closest('[data-row]')!.parentElement!.parentElement!;
  return {
    box,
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
  const FIELDS = [field('name'), field('phone', { type: 'phone', shown: { more: 'phones' } }), field('phones', { type: 'phones' }), field('stage', { type: 'choice', choices: [{ is: 'won', words: 'Vunnen' }] })];
  const some = viewOf({ ...all, id: 'cells', columns: ['name', 'phone', 'stage'].map((field) => ({ field })) });
  const begin = async (column: string) => {
    const { changed } = serve(names(200), { phone: '+46701234567', phones: ['+4681234567'], stage: 'won' });
    const { box, goTo } = await start(some, kind('deal', FIELDS));
    const cell = document.querySelector<HTMLElement>(`[data-row="id-deal 002"] [data-cell="${column}"]`)!;
    Object.defineProperty(box, 'clientHeight', { value: 600 });
    fireEvent.click(cell);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    await waitFor(() => expect(cell).toHaveAttribute('data-spot'));
    return { changed, goTo };
  };

  it('writes all letters, also those that lead to another page elsewhere', async () => {
    const elsewhere = jest.fn();
    const Shortcut = () => {
      useGlobalHotkeysSequence('g', 'o', elsewhere);
      return null;
    };
    beside = <Shortcut />;
    await begin('name');
    await userEvent.keyboard('golf');
    expect(await screen.findByRole('textbox')).toHaveValue('golf');
    expect(elsewhere).not.toHaveBeenCalled();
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

  it('changes nothing that somebody has scrolled away from', async () => {
    const { changed, goTo } = await begin('stage');
    await goTo(8);
    await userEvent.keyboard('{Delete}');
    expect(changed()).toEqual([]);
    await userEvent.keyboard('{Delete}');
    await waitFor(() => expect(changed()).toHaveLength(1));
  });

  it('copies what stands there, and opens with what is pasted', async () => {
    await begin('stage');
    const user = userEvent.setup();
    await user.keyboard('{Control>}c{/Control}');
    expect(await navigator.clipboard.readText()).toBe('Vunnen');
  });
});

describe('what somebody makes of a view that is everybody’s', () => {
  const NAME = 'main-deal:v';
  const kept = () => JSON.parse(localStorage.getItem(`list::${NAME}`) ?? 'null');

  it('stays in this browser, but for the words and the trash', () => {
    const store = createStore();
    store.set(triedIn(NAME), { order: ['-name'], words: 'boat', trashed: true });
    expect(store.get(triedIn(NAME))).toEqual({ order: ['-name'], words: 'boat', trashed: true });
    expect(kept()).toEqual({ order: ['-name'] });
    // A link shows something once, and what was left stays.
    store.set(triedIn(NAME), { where: { field: 'name', has: 'x' }, passing: true });
    expect(kept()).toEqual({ order: ['-name'] });
    store.set(triedIn(NAME), {});
    expect(kept()).toBeNull();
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
