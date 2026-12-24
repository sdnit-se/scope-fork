import { act, renderHook, screen, waitFor } from '@testing-library/react';
import { Refused, scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { see, seen } from '@/records/seen';
import { useSave } from '@/records/useSave';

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
