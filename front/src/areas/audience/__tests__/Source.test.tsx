import { render, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import { around } from '@/records/__tests__/cell';
import Source from '~/areas/audience/Source';

afterEach(() => jest.restoreAllMocks());

it('says which views nobody else sees, since colleagues send to the list too', async () => {
  const rows: Record<string, object[]> = {
    list: [{ id: 'l', name: 'News', view: null }],
    view: [
      { id: 'a', name: 'Everyone', owner: null },
      { id: 'b', name: 'My own', owner: { id: 'me', name: 'Me' } },
    ],
  };
  jest.spyOn(scope, 'find').mockImplementation((async (kind: string) => ({ rows: rows[kind], rests: [] })) as never);
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    void ask().then(hear);
    return () => undefined;
  }) as never);
  const { World } = around([]);
  render(
    <Routes location="/lists/l">
      <Route path="/lists/:id" element={<Source />} />
    </Routes>,
    { wrapper: World },
  );
  expect(await screen.findByRole('option', { name: 'My own · Bara jag' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Everyone' })).toBeInTheDocument();
});
