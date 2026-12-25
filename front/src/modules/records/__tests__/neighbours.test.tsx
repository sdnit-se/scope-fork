import { render, screen, waitFor } from '@testing-library/react';
import { type Find, scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { cameFrom } from '@/lists/useList';
import { neighbours } from '@/records/neighbours';
import { Breadcrumb } from '@/records/page/Breadcrumb';

it('says which place a record has in its group of the first view, on a page that was opened by its address', async () => {
  const deal = kind('deal', [
    field('name'),
    field('stage', {
      type: 'choice',
      choices: [{ is: 'offer', words: 'Offert' }],
    }),
  ]);
  const asked: unknown[] = [];
  globalThis.fetch = jest.fn((address: string, { body }: { body?: string }) => {
    if (!address.endsWith('/do')) return new Promise(() => {});
    const { steps } = JSON.parse(body ?? '{}') as { steps: { do: string; with: Find }[] };
    asked.push(...steps.map((step) => step.with));
    const answers = steps.map(({ do: name }) =>
      name === 'beside'
        ? { at: 2, count: 3, before: 'd1', after: 'd3', rests: ['deal'] }
        : {
            rests: ['view'],
            rows: [
              {
                id: 'v1',
                name: 'Efter stadium',
                looks: 'board',
                ask: { kind: 'deal', order: ['name'] },
                groups: { by: 'stage' },
                owner: null,
              },
            ],
          },
    );

    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ id: '', changes: [], later: [], answers }),
    });
  }) as unknown as typeof fetch;
  const { World } = around([deal, kind('view', [field('name')])]);
  render(
    <World>
      <Breadcrumb
        kind={deal}
        row={{ id: 'd2', name: 'Second deal', stage: 'offer' }}
      />
    </World>,
  );

  expect(
    await screen.findByText('(2/3 i Efter stadium → Offert)'),
  ).toBeVisible();
  await waitFor(() =>
    expect(asked).toContainEqual(
      {
        id: 'd2',
        list: {
          kind: 'deal',
          where: { field: 'stage', is: 'offer' },
          order: ['name'],
          trashed: false,
        },
      },
    ),
  );
});

it('goes on to the next one also from a record that has just left the list', async () => {
  const task = kind('task', [field('name')]);
  const { store, World } = around([task]);
  store.set(cameFrom('task'), { kind: 'task', where: { field: 'done', is: false }, order: ['due'] });
  const stood: Record<string, object> = {
    t1: { at: 1, count: 3, before: null, after: 't2' },
    t2: { at: 2, count: 3, before: 't1', after: 't3' },
  };
  jest.spyOn(scope, 'act').mockImplementation((async (_: string, { id }: { id: string }) => ({
    answer: { count: 2, ...stood[id], rests: ['task'] },
  })) as never);
  jest.spyOn(scope, 'watch').mockImplementation(((ask: () => Promise<unknown>, hear: (answer: unknown) => void) => {
    void ask().then(hear);
    return () => {};
  }) as never);
  const { rerender } = render(<Breadcrumb kind={task} row={{ id: 't1', name: 'Ring' }} />, { wrapper: World });
  expect(await screen.findByText('(1/3)')).toBeVisible();
  rerender(<Breadcrumb kind={task} row={{ id: 't2', name: 'Mejla' }} />);
  expect(await screen.findByText('(2/3)')).toBeVisible();

  // Thrown away it stands among others that are.
  stood.t2 = { at: 7, count: 9, before: 'old', after: 'older' };
  rerender(<Breadcrumb kind={task} row={{ id: 't2', name: 'Mejla', trashed_at: '2026-12-25' }} />);
  expect(await screen.findByText('(7/9)')).toBeVisible();
  delete stood.t2;
  expect(await neighbours(store, 'task', 't2')).toMatchObject({ before: 't1', after: 't3' });
  // Of one that never stood there nothing is known.
  expect((await neighbours(store, 'task', 't9')).after).toBeUndefined();
  jest.restoreAllMocks();
});
