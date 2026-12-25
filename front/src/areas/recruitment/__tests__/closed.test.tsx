import { HelmetProvider } from '@dr.pogodin/react-helmet';
import { act, render, screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { kindsState } from '@/records/kinds';
import { areaRoutes } from '~/areas/routes';

afterEach(() => jest.restoreAllMocks());

const ANSWERS: Record<string, unknown> = {
  find: { rows: [], rests: ['application'] },
  'sealed.read': {
    notes: [{ id: 'n', text: 'Bad om mer', made_at: '2026-12-25T10:00:00Z', by: 'Rut', written: null }],
    rests: ['sealed'],
  },
  'application.answers': {
    answers: { received: '2026-12-25T10:00:00Z', form: 'Jobb', page: null, said: { message: 'Bad om mer' }, withheld: [] },
    rests: ['application'],
  },
};

it.each(['notes', 'answers'])(
  'shows no more of the %s of an application once the role that opens them has been taken away',
  async (page) => {
    jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, show: (answer: unknown) => void) => {
      void ask().then(show);
      return () => {};
    }) as never);
    jest.spyOn(scope, 'act').mockImplementation((async (name: string) => ({ answer: ANSWERS[name] })) as never);
    jest.spyOn(scope, 'find').mockResolvedValue(ANSWERS.find as never);
    const [application, sealed] = ['application', 'sealed'].map((name) => kind(name, [field('name')]));
    const { World, store } = around([application, sealed]);
    const element = areaRoutes(false).find(({ path }) => path === `/recruitment/${page}/:id`)?.element;
    render(
      <HelmetProvider>
        <Routes>
          <Route path="*" element={element} />
        </Routes>
      </HelmetProvider>,
      { wrapper: World },
    );
    await screen.findByText('Bad om mer');

    // The kinds are asked for again when somebody's roles change.
    act(() => store.set(kindsState, [application]));
    expect(screen.queryByText('Bad om mer')).toBeNull();
    await screen.findByText('Det finns ingen sida här');
  },
);
