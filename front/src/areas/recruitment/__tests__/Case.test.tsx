import { render, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import Case from '~/areas/recruitment/Case';

afterEach(() => jest.restoreAllMocks());

it.each([
  ['may lift a legal hold', ['see', 'make', 'trash'], 1],
  ['may only put one', ['see', 'make'], 0],
])('offers to lift a hold to whoever %s', async (_, may, count) => {
  const answers: Record<string, unknown> = {
    hold: [
      {
        id: 'h',
        why: 'Somebody asked for it',
        made_at: '2026-12-01T09:00:00Z',
      },
    ],
    application: [{ id: 'a' }],
  };
  jest.spyOn(scope, 'find').mockImplementation(((name: string) =>
    Promise.resolve({ rows: answers[name] ?? [], rests: [] })) as never);
  jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { changes: [], rests: [] } } as never);
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    heard: (answer: unknown) => void,
  ) => {
    void ask().then(heard);
    return () => {};
  }) as never);
  const { World } = around([
    kind('application', [field('stage')]),
    { ...kind('hold', [field('why')]), may },
  ]);
  render(
    <Routes>
      <Route path="*" element={<Case />} />
    </Routes>,
    { wrapper: World },
  );

  await screen.findByText('Somebody asked for it');
  expect(screen.queryAllByText('Häv spärren')).toHaveLength(count);
});
