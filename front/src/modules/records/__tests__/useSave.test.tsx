import { act, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Refused, scope } from 'scope';

import {
  type CurrentWorkspaceMember,
  currentWorkspaceMemberState,
} from '@/auth/states/currentWorkspaceMemberState';
import { around, field, kind } from '@/records/__tests__/cell';
import { see, seen } from '@/records/seen';
import { useMake } from '@/records/useMake';
import { useInputSave, useSave, useSendKept } from '@/records/useSave';
import { type Values } from '@/records/values';
import { lookWith } from '~/areas/signin/standing';

const deal = kind('deal', [
  field('name'),
  field('company', { type: 'link', links: 'company' }),
]);
const said = { id: '', answers: [], changes: [], later: [] };

afterEach(() => jest.restoreAllMocks());

const start = () => {
  const { store, World } = around([deal]);
  const { result } = renderHook(useSave, { wrapper: World });
  see(store, 'deal', [{ id: '1', name: 'Boats', company: null }]);

  return {
    store,
    save: (values: Record<string, unknown>) =>
      result.current('deal', '1', values),
    name: () => seen(store, '1')?.name,
  };
};

const changes = (call: jest.SpyInstance) =>
  call.mock.calls.map(([[step]]) => step.with.changes[0]);

it('shows a value at once and sends what stood there', async () => {
  const call = jest.spyOn(scope, 'call').mockResolvedValue({ ...said });
  const { save, name, store } = start();
  await act(async () => {
    const saving = save({
      name: 'Åkdon',
      company: { id: 'c1', name: 'Fjell' },
    });
    expect(name()).toBe('Åkdon');
    expect(await saving).toBe(true);
  });
  expect(changes(call)).toEqual([
    {
      kind: 'deal',
      id: '1',
      set: { name: 'Åkdon', company: 'c1' },
      from: { name: 'Boats', company: null },
    },
  ]);
  expect(seen(store, '1')?.company).toEqual({ id: 'c1', name: 'Fjell' });
});

it('sends nothing when nothing is new', async () => {
  const call = jest.spyOn(scope, 'call').mockResolvedValue({ ...said });
  const { save } = start();
  await act(() => save({ name: 'Boats', company: null }));
  expect(call).not.toHaveBeenCalled();
});

it('goes back to what the server last said when it is refused, and says why', async () => {
  let refuse = (_: unknown) => {};
  jest
    .spyOn(scope, 'call')
    .mockReturnValue(new Promise((_, reject) => (refuse = reject)));
  const { save, name, store } = start();
  const saving = save({ name: 'Åkdon' });
  await waitFor(() => expect(scope.call).toHaveBeenCalled());
  act(() => see(store, 'deal', [{ id: '1', name: 'Skepp' }]));
  expect(name()).toBe('Åkdon');
  await act(async () => {
    refuse(
      new Refused({ code: 'taken', sentence: 'Kajsa var först.', record: '2' }),
    );
    expect(await saving).toBe(false);
  });
  expect(name()).toBe('Skepp');
  expect(await screen.findByText('Kajsa var först.')).toBeVisible();
  expect(screen.getByRole('link')).toHaveAttribute(
    'href',
    expect.stringContaining('/object/deal/2'),
  );
});

it('sends two edits of the same field one after the other', async () => {
  const answers: ((answer: typeof said) => void)[] = [];
  const call = jest
    .spyOn(scope, 'call')
    .mockImplementation(
      () => new Promise((resolve) => void answers.push(resolve as never)),
    );
  const { save, name } = start();
  const both = [save({ name: 'First' }), save({ name: 'Second' })];
  await waitFor(() => expect(answers).toHaveLength(1));
  expect(name()).toBe('Second');
  await act(async () => {
    answers[0](said);
    await both[0];
  });
  expect(name()).toBe('Second');
  await waitFor(() => expect(answers).toHaveLength(2));
  await act(async () => {
    answers[1](said);
    await both[1];
  });
  expect(changes(call).map(({ from }) => from)).toEqual([
    { name: 'Boats' },
    { name: 'First' },
  ]);
  expect(name()).toBe('Second');
});

const open = (me?: CurrentWorkspaceMember) => {
  const { store, World } = around([deal]);
  if (me) store.set(currentWorkspaceMemberState.atom, me);
  see(store, 'deal', [{ id: '1', name: 'Boats', company: null }]);
  const { result } = renderHook(() => useInputSave('deal', '1'), {
    wrapper: World,
  });

  return { store, save: (values: Values) => result.current(values) };
};

it('does not write over what a colleague saved while an input was open, unless one says so', async () => {
  const call = jest
    .spyOn(scope, 'call')
    .mockRejectedValueOnce(
      new Refused({ code: 'moved', sentence: 'Kajsa var först.' }),
    )
    .mockResolvedValue({ ...said });
  const { store, save } = open();
  act(() => see(store, 'deal', [{ id: '1', name: 'Skepp' }]));
  await act(() => save({ name: 'Boats' }));
  expect(call).not.toHaveBeenCalled();

  await act(() => save({ name: 'Åkdon' }));
  expect(seen(store, '1')?.name).toBe('Skepp');
  await userEvent.click(
    await screen.findByRole('button', { name: 'Spara min ändring' }),
  );
  await waitFor(() => expect(seen(store, '1')?.name).toBe('Åkdon'));
  expect(changes(call).map(({ from }) => from)).toEqual([
    { name: 'Boats' },
    { name: 'Skepp' },
  ]);
});

it('starts from what stands there when the first try was refused, and not from that', async () => {
  const call = jest
    .spyOn(scope, 'call')
    .mockRejectedValueOnce(
      new Refused({ code: 'taken', sentence: 'En annan har det.', field: 'name' }),
    )
    .mockResolvedValue({ ...said });
  const { save } = open();
  await act(async () => expect(await save({ name: 'Åkdon' })).toBe(false));
  await act(async () => expect(await save({ name: 'Åkdonet' })).toBe(true));
  await act(async () => expect(await save({ name: 'Åkdonen' })).toBe(true));
  expect(changes(call).map(({ from }) => from)).toEqual([
    { name: 'Boats' },
    { name: 'Boats' },
    { name: 'Åkdonet' },
  ]);
});

const away = () =>
  new Refused({ code: 'busy', sentence: 'Scope cannot be reached. Try again.' });
const out = () => new Refused({ code: 'signed-out', sentence: 'Sign in.' });

it('still offers to save it to whoever looked away for minutes', async () => {
  jest.useFakeTimers();
  jest
    .spyOn(scope, 'call')
    .mockRejectedValue(
      new Refused({ code: 'moved', sentence: 'Kajsa var först.' }),
    );
  const { save } = open();
  await act(async () => expect(await save({ name: 'Åkdon' })).toBe(false));
  await act(() => jest.advanceTimersByTimeAsync(300_000));
  expect(
    screen.getByRole('button', { name: 'Spara min ändring' }),
  ).toBeVisible();
  jest.useRealTimers();
});

it('keeps what was typed while the server is away, says so, and sends the same call until it answers', async () => {
  jest.useFakeTimers();
  const call = jest
    .spyOn(scope, 'call')
    .mockRejectedValueOnce(away())
    .mockRejectedValueOnce(away())
    .mockResolvedValue({ ...said });
  const { store, save } = open();
  const saving = save({ name: 'Åkdon' });
  await act(() => jest.advanceTimersByTimeAsync(5_000));
  expect(seen(store, '1')?.name).toBe('Åkdon');
  expect(screen.getByText(/Det du skrev är inte sparat än/)).toBeVisible();

  await act(() => jest.advanceTimersByTimeAsync(5_000));
  expect(await saving).toBe(true);
  expect(seen(store, '1')?.name).toBe('Åkdon');
  expect(call).toHaveBeenCalledTimes(3);
  expect(call.mock.calls[2]).toEqual(call.mock.calls[0]);
  expect(screen.queryByText(/Det du skrev är inte sparat än/)).toBeNull();
  expect(
    screen.getByText('Scope svarar igen, och det du skrev är sparat.'),
  ).toBeVisible();
  jest.useRealTimers();
});

it('sends what was typed when the session ended once they are in again', async () => {
  const me = { id: 'm1' } as CurrentWorkspaceMember;
  const call = jest.spyOn(scope, 'call').mockRejectedValue(out());
  lookWith(async () => false);
  const { store, save } = open(me);
  await act(async () => expect(await save({ name: 'Åkdon' })).toBe(false));

  // Another page, where nothing of the record has been seen yet.
  call.mockClear().mockResolvedValue({ ...said });
  const next = around([deal]);
  next.store.set(currentWorkspaceMemberState.atom, me);
  renderHook(useSendKept, { wrapper: next.World });
  expect(
    await screen.findByText('Det du skrev senast är sparat nu.'),
  ).toBeVisible();
  expect(changes(call)).toEqual([
    {
      kind: 'deal',
      id: '1',
      set: { name: 'Åkdon' },
      from: { name: 'Boats' },
    },
  ]);
  expect(localStorage).toHaveLength(0);
  expect(store).not.toBe(next.store);
});

it('makes a record once when one presses again after an answer was lost', async () => {
  const call = jest
    .spyOn(scope, 'call')
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValue({ ...said });
  const { World } = around([deal]);
  const { result } = renderHook(useMake, { wrapper: World });
  const boats = { kind: 'deal', id: 'd1', values: { name: 'Boats' } };
  await act(async () => expect(await result.current(boats)).toBe(false));
  await act(async () => expect(await result.current(boats)).toBe(true));
  expect(call.mock.calls[1]).toEqual(call.mock.calls[0]);
  expect(call.mock.calls[0][1]).toEqual({ id: 'd1' });
});

it('writes what was typed since on the record that the first try made', async () => {
  const call = jest
    .spyOn(scope, 'call')
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockRejectedValueOnce(
      new Refused({ code: 'taken', sentence: 'That id was used.' }),
    )
    .mockResolvedValue({ ...said });
  const { World } = around([deal]);
  const { result } = renderHook(useMake, { wrapper: World });
  const boats = { kind: 'deal', id: 'd1', values: { name: 'Boats' } };
  await act(async () => expect(await result.current(boats)).toBe(false));
  const oars = { ...boats, values: { name: 'Oars', company: { id: 'c1' } } };
  await act(async () => expect(await result.current(oars)).toBe(true));
  expect(changes(call)[2]).toEqual({
    kind: 'deal',
    id: 'd1',
    set: { name: 'Oars', company: 'c1' },
  });
});

it('says it when another record has a value that only one may have', async () => {
  const call = jest.spyOn(scope, 'call').mockRejectedValue(
    new Refused({
      code: 'taken',
      sentence: 'En annan post har redan samma name.',
      field: 'name',
    }),
  );
  const { World } = around([deal]);
  const { result } = renderHook(useMake, { wrapper: World });
  await act(async () =>
    expect(await result.current({ kind: 'deal', id: 'd1' })).toBe(false),
  );
  expect(call).toHaveBeenCalledTimes(1);
  expect(
    await screen.findByText('En annan post har redan samma name.'),
  ).toBeVisible();
});
