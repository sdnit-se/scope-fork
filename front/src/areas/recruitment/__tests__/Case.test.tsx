import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import Case from '~/areas/recruitment/Case';

afterEach(() => jest.restoreAllMocks());

/** The page of a case, with what the server says of it and what the reader may do. */
const show = (
  application: Record<string, unknown>,
  hold: Record<string, unknown>[],
  kinds: ReturnType<typeof kind>[],
) => {
  const answers: Record<string, unknown> = { hold, application: [application] };
  jest.spyOn(scope, 'find').mockImplementation(((name: string) =>
    Promise.resolve({ rows: answers[name] ?? [], rests: [] })) as never);
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    heard: (answer: unknown) => void,
  ) => {
    void ask().then(heard);
    return () => {};
  }) as never);
  const act = jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { changes: [], rests: [] } } as never);
  const { World } = around([kind('application', [field('stage')]), ...kinds]);
  render(
    <Routes>
      <Route path="*" element={<Case />} />
    </Routes>,
    { wrapper: World },
  );

  return act;
};

it.each([
  ['may lift a legal hold', ['see', 'make', 'trash'], 1],
  ['may only put one', ['see', 'make'], 0],
])('offers to lift a hold to whoever %s', async (_, may, count) => {
  show(
    { id: 'a' },
    [{ id: 'h', why: 'Somebody asked for it', made_at: '2026-12-01T09:00:00Z' }],
    [{ ...kind('hold', [field('why')]), may }],
  );

  await screen.findByText('Somebody asked for it');
  expect(screen.queryAllByText('Häv spärren')).toHaveLength(count);
});

it('confirms a case at the first press, straight from the day that was written', async () => {
  const act = show(
    { id: 'a', stage: 'lost', keeping: 'check', closed_on: null },
    [],
    [kind('sealed', [])],
  );
  const set = jest
    .spyOn(scope, 'set')
    .mockReturnValue(new Promise(() => {}) as never);

  const day = await screen.findByLabelText('Avslutad, innan den kom hit');
  await userEvent.click(day);
  fireEvent.change(day, { target: { value: '2026-03-04' } });
  await userEvent.click(
    screen.getByRole('button', { name: 'Alla byten finns med: bekräfta' }),
  );

  expect(set).toHaveBeenCalledWith(
    'application',
    expect.anything(),
    { closed_on: '2026-03-04' },
    { closed_on: null },
  );
  expect(act).toHaveBeenCalledWith('case.confirm', expect.anything());
});
