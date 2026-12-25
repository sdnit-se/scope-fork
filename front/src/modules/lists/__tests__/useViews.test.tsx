import { renderHook, waitFor } from '@testing-library/react';
import { scope } from 'scope';

import { useViews } from '@/lists/useList';
import { around, field, kind } from '@/records/__tests__/cell';

afterEach(() => jest.restoreAllMocks());

it('offers no view that sorts out by what somebody may not see', async () => {
  const company = kind('company', [field('name')]);
  const view = (id: string, where?: object) => ({
    id,
    name: id,
    looks: 'table',
    ask: { kind: 'company', where },
    columns: [],
    groups: null,
    owner: null,
  });
  const rows = [
    view('all'),
    view('named', { field: 'name', empty: false }),
    view('with deals', { field: 'deals', from: 1 }),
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
  const { World } = around([company, kind('view', [field('name')])]);
  const { result } = renderHook(() => useViews(company), { wrapper: World });

  await waitFor(() =>
    expect(result.current?.map(({ id }) => id)).toEqual(['all', 'named']),
  );
});
