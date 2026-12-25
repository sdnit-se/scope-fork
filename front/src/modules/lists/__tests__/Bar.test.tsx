import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { scope } from 'scope';

import { NumberFormat } from '@/localization/constants/NumberFormat';
import { workspaceMemberFormatPreferencesState } from '@/localization/states/workspaceMemberFormatPreferencesState';
import { Bar } from '@/lists/Bar';
import { led, ListContext, type Tried, triedIn, useList, useListOf } from '@/lists/useList';
import { viewOf } from '@/lists/view';
import { around, field, kind } from '@/records/__tests__/cell';
import { WorkspaceSurfaceContext } from '@/ui/layout/contexts/WorkspaceSurfaceContext';

let isPhone = false;
jest.mock('twenty-ui/utilities', () => ({ ...jest.requireActual<object>('twenty-ui/utilities'), useIsMobile: () => isPhone }));

const deal = kind('deal', [
  field('name'),
  field('amount', { type: 'money' }),
  field('chance', { type: 'number', shown: { as: 'percent' } }),
  field('stage', { type: 'choice', choices: [{ is: 'won', words: 'Vunnen' }, { is: 'lost', words: 'Förlorad' }] }),
  field('firm', { type: 'link', links: 'company' }),
]);

/** The buttons above a list, with what the list asks for. */
const start = (where: object, order?: string[], type: 'main' | 'side-panel' = 'main') => {
  jest.spyOn(scope, 'act').mockResolvedValue({ answer: { rows: [], groups: [], rests: [] } } as never);
  jest.spyOn(scope, 'watch').mockReturnValue(() => {});
  const view = viewOf({ id: JSON.stringify(where), name: 'All', looks: 'table', ask: { kind: 'deal', where, order }, columns: [], groups: null });
  const asked: { where?: unknown; columns?: unknown; tried?: (change: (was: Tried) => Tried) => void } = {};
  const Said = () => {
    const { where, view, set } = useList();
    Object.assign(asked, { where, columns: view.columns });
    return <button onClick={() => set({ columns: [{ field: 'name', width: 300 }] })}>Wider</button>;
  };
  const Above = () => (
    <WorkspaceSurfaceContext.Provider value={{ type, instanceId: type, ownsRouteLocation: true }}>
      <ListContext.Provider value={useListOf('place', deal, [view], view)}>
        <Bar />
        <Said />
      </ListContext.Provider>
    </WorkspaceSurfaceContext.Provider>
  );
  const { store, World } = around([deal, kind('company', [field('name')])]);
  store.set(workspaceMemberFormatPreferencesState.atom, (was) => ({ ...was, numberFormat: NumberFormat.SPACES_AND_COMMA }));
  asked.tried = (change) => store.set(triedIn(`place:${view.id}`), change);
  render(<Above />, { wrapper: World });
  return asked;
};

afterEach(() => jest.restoreAllMocks());

it.each([
  ['chance', 0.5, '50 %', '12,5', 0.125, '12,5 %'],
  ['amount', 1000, '1000', '1 250 000 kr', 1250000, '1250000'],
])('asks for %s as somebody writes it', async (name, was, shown, typed, value, then) => {
  const asked = start({ field: name, from: was });
  await userEvent.click(screen.getByText(`≥ ${shown}`));
  const box = await screen.findByRole('searchbox', { name });
  expect(box).toHaveValue(shown.replace(' %', ''));
  await userEvent.clear(box);
  await userEvent.type(box, typed);
  expect(asked.where).toEqual({ field: name, from: value });
  expect(screen.getByText(`≥ ${then}`)).toBeVisible();
});

it.each([['main', true], ['side-panel', false]] as const)('has the search beside the buttons where there is room, in the %s', (type, isBeside) => {
  start({}, [], type);
  expect(screen.getByText('Filtrera').closest('button')!.parentElement!.contains(screen.getByPlaceholderText('Sök'))).toBe(isBeside);
});

it('asks for nothing, and says so, when a number could be two', async () => {
  const asked = start({ field: 'amount', from: 1000 });
  await userEvent.click(screen.getByText('≥ 1000'));
  const box = await screen.findByRole('searchbox', { name: 'amount' });
  await userEvent.clear(box);
  await userEvent.type(box, '150.000');
  expect(screen.getByRole('alert')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(asked.where).toBeUndefined());
});

it('takes a test away when nothing is left in it', async () => {
  const asked = start({ field: 'stage', is: ['won'] });
  await userEvent.click(screen.getByText(': Vunnen'));
  const choice = (await screen.findAllByText('Vunnen')).at(-1)!;
  await userEvent.click(choice);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(asked.where).toBeUndefined());
});

it('takes away one test after the other when both are on one field', async () => {
  const asked = start({ all: [{ field: 'amount', from: 1000 }, { field: 'amount', to: 5000 }] });
  await userEvent.click(screen.getAllByTestId('remove-icon-amount')[0]);
  expect(asked.where).toEqual({ field: 'amount', to: 5000 });
  await userEvent.click(screen.getByTestId('remove-icon-amount'));
  expect(asked.where).toBeUndefined();
});

it('is back where somebody was before a link once they take its last test away', async () => {
  const asked = start({});
  act(() => asked.tried!((was) => led({ ...was, where: { field: 'stage', is: ['won'] } }, { where: { all: [{ field: 'name', has: 'net' }, { field: 'amount', from: 1000 }] } }, null)));
  await userEvent.click(await screen.findByTestId('remove-icon-name'));
  expect(asked.where).toEqual({ field: 'amount', from: 1000 });
  await userEvent.click(screen.getByTestId('remove-icon-amount'));
  expect(asked.where).toEqual({ field: 'stage', is: ['won'] });
  // The page of the trash leads here too.
  act(() => asked.tried!((was) => led(was, { where: null, trashed: true, order: ['trashed_at'] }, null)));
  await userEvent.click(await screen.findByTestId('remove-icon-Raderad'));
  expect(asked.where).toEqual({ field: 'stage', is: ['won'] });
  expect(screen.queryByTestId('remove-icon-Raderad')).toBeNull();
  await userEvent.click(screen.getByTestId('remove-icon-stage'));
  expect(asked.where).toBeUndefined();
});

it('leaves the columns that somebody has arranged when they reset what they asked', async () => {
  const asked = start({});
  await userEvent.click(screen.getByText('Wider'));
  await userEvent.type(screen.getByPlaceholderText('Sök'), 'boat');
  await userEvent.click(await screen.findByText('Återställ'));
  expect(asked).toMatchObject({ where: undefined, columns: [{ field: 'name', width: 300 }] });
});

describe('a rule of an advanced filter that is emptied', () => {
  const [boats, won] = [{ field: 'name', has: 'boat' }, { field: 'stage', is: ['won'] }];
  const empty = async (where: object) => {
    const asked = start(where);
    await userEvent.click(screen.getByText('Avancerat filter'));
    return asked;
  };
  const back = async () => userEvent.click((await screen.findAllByText('Tillbaka')).at(-1)!);
  const clear = async () => {
    await userEvent.click(await screen.findByText('name: boat'));
    await userEvent.clear(await screen.findByRole('searchbox'));
  };

  it('is gone when the menu closes', async () => {
    const asked = await empty({ any: [boats, won] });
    await clear();
    expect(asked.where).toEqual({ any: [boats, won] });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(asked.where).toEqual({ any: [won] }));
  });

  it('is gone when somebody goes back to the others, and is another when they write one', async () => {
    const asked = await empty({ any: [won, boats] });
    await clear();
    await userEvent.keyboard('net');
    await back();
    expect(asked.where).toEqual({ any: [won, { field: 'name', has: 'net' }] });
    await userEvent.click(await screen.findByText('name: net'));
    await userEvent.clear(await screen.findByRole('searchbox'));
    await back();
    expect(asked.where).toEqual({ any: [won] });
    await userEvent.keyboard('{Escape}');
    expect(asked.where).toEqual({ any: [won] });
  });

  it('takes its group with it when it was the last there', async () => {
    const asked = await empty({ any: [won, { all: [boats, won] }] });
    await userEvent.click(await screen.findByText('Alla av 2'));
    await clear();
    await back();
    expect(asked.where).toEqual({ any: [won, { all: [won] }] });
    await userEvent.click(screen.getByText('stage: Vunnen'));
    await userEvent.click((await screen.findAllByText('Vunnen')).at(-1)!);
    await back();
    expect(asked.where).toEqual({ any: [won] });
    expect(await screen.findByText('Lägg till regel')).toBeVisible();
  });

  it('closes the menu when no rule is left, and leaves the next filter as it is', async () => {
    const other = { any: [won, { field: 'name', has: 'net' }] };
    const asked = start({ all: [{ any: [boats] }, other] });
    await userEvent.click(screen.getAllByText('Avancerat filter')[0]);
    await clear();
    await back();
    expect(asked.where).toEqual(other);
    await waitFor(() => expect(screen.queryByText('Lägg till regel')).toBeNull());
  });

  describe('while the filter is being made', () => {
    const begin = async () => {
      const asked = start({});
      await userEvent.click(screen.getByText('Filtrera'));
      await userEvent.click(await screen.findByText('Avancerat filter'));
      return asked;
    };
    const add = async (word: string) => {
      await userEvent.click(await screen.findByText('Lägg till regel'));
      await userEvent.click((await screen.findAllByText('name')).at(-1)!);
      await userEvent.type((await screen.findAllByRole('searchbox')).at(-1)!, word);
      await back();
    };
    const net = { field: 'name', has: 'net' };

    it('leaves the others alone where all have to fit', async () => {
      const asked = await begin();
      await userEvent.click(await screen.findByText('Alla av'));
      await add('boat');
      await add('net');
      expect(asked.where).toEqual({ all: [boats, net] });
      await clear();
      await back();
      expect(await screen.findByText('Lägg till regel')).toBeVisible();
      expect(asked.where).toEqual({ all: [net] });
    });

    it('leaves it so that none may fit, also when it was the only one', async () => {
      const asked = await begin();
      await userEvent.click(await screen.findByText('Inget av'));
      await add('boat');
      expect(asked.where).toEqual({ none: [boats] });
      await clear();
      await back();
      expect(asked.where).toBeUndefined();
      await add('net');
      expect(asked.where).toEqual({ none: [net] });
    });
  });
});

it('asks for the one that is looked for, also when Enter comes before the answer', async () => {
  let answer = () => {};
  jest.spyOn(scope, 'call').mockImplementation((async ([first]: { do: string }[]) => {
    if (first.do !== 'search') return { answers: [{ rows: [{ id: 'c1', name: 'Fjordbyn' }] }] };
    await new Promise<void>((go) => (answer = go));
    return { answers: [{ hits: [{ id: 'c2', kind: 'company', name: 'Åre Fjäll' }] }, { rows: [] }] };
  }) as never);
  const asked = start({ field: 'name', has: 'x' });
  await userEvent.click(screen.getByText('Filtrera'));
  await userEvent.click(await screen.findByText('firm'));
  await screen.findByText('Fjordbyn');
  await userEvent.type(await screen.findByRole('searchbox'), 'are{Enter}');
  await waitFor(() => {
    answer();
    expect(asked.where).toMatchObject({ all: [{ field: 'name' }, { field: 'firm', is: ['c2'] }] });
  });
});

it('leaves the row with the buttons to them on a phone, where a search beside them would push them off the screen', () => {
  const beside = () => screen.getByRole('button', { name: 'Filtrera' }).parentElement?.parentElement?.contains(screen.getByRole('textbox', { name: 'Sök' }));
  start({});
  expect(beside()).toBe(true);
  cleanup();
  isPhone = true;
  start({});
  expect(beside()).toBe(false);
  isPhone = false;
});

it('says so when the list is sorted by what is closed to whoever looks', () => {
  start({ field: 'stage', is: ['won'] }, ['-invoiced', 'name']);
  expect(screen.getByText('Ordningen i den här listan är stängd för dig.')).toBeVisible();
  expect(screen.getByTestId('remove-icon-name')).toBeVisible();
  cleanup();
  start({ field: 'stage', is: ['won'] }, ['-amount']);
  expect(screen.queryByText(/stängd för dig/)).toBeNull();
});
