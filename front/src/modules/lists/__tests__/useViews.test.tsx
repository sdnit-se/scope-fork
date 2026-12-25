import { renderHook, waitFor } from '@testing-library/react';
import { scope } from 'scope';

import { useViews } from '@/lists/useList';
import { around, field, kind } from '@/records/__tests__/cell';

afterEach(() => jest.restoreAllMocks());

it.each([
  ['whose own it is', ['see'], ['all', 'named', 'mine with deals']],
  ['who arranges the fields', ['see', 'change'], ['all', 'named', 'with deals', 'mine with deals']],
])('offers a view that asks about an unknown field only to somebody %s', async (_, may, offered) => {
  const company = kind('company', [field('name')]);
  const view = (id: string, where?: object, owner: object | null = null) => ({
    id,
    name: id,
    looks: 'table',
    ask: { kind: 'company', where },
    columns: [],
    groups: null,
    owner,
  });
  const rows = [
    view('all'),
    view('named', { field: 'name', empty: false }),
    view('with deals', { field: 'deals', from: 1 }),
    view('mine with deals', { field: 'deals', from: 1 }, { id: 'me', name: 'Me' }),
  ];
  jest
    .spyOn(scope, 'act')
    .mockResolvedValue({ answer: { rows, rests: [] } } as never);
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    heard: (answer: unknown) => void,
  ) => {
    void ask().then(heard);
    return () => {};
  }) as never);
  const { World } = around([company, kind('view', [field('name')]), { ...kind('field', []), may }]);
  const { result } = renderHook(() => useViews(company), { wrapper: World });

  await waitFor(() =>
    expect(result.current?.map(({ id }) => id)).toEqual(offered),
  );
});
