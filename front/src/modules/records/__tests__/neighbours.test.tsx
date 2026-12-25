import { render, screen, waitFor } from '@testing-library/react';
import { type Find, scope } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { cameFrom } from '@/lists/useList';
import { neighbours } from '@/records/neighbours';
import { Breadcrumb } from '@/records/page/Breadcrumb';
import { see } from '@/records/seen';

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

it.each([
  ['has left the list', {}, false, 'd3'],
  ['was thrown away on its page', { trashed_at: '2026-12-25T09:00:00Z' }, false, 'd3'],
  ['was opened in the trash', { trashed_at: '2026-12-25T09:00:00Z' }, true, 't3'],
])('goes on to the next one from a record that %s', async (_, later, isOpenedThere, next) => {
  const deal = kind('deal', [field('name')]);
  let isIn = true;
  const beside = jest.spyOn(scope, 'act').mockImplementation((async (_name: string, { list }: { list: Find }) => ({
    answer: list.trashed
      ? { at: 1, count: 2, before: 't1', after: 't3', rests: ['deal'] }
      : isIn
        ? { at: 2, count: 3, before: 'd1', after: 'd3', rests: ['deal'] }
        : { at: null, count: 2, before: null, after: null, rests: ['deal'] },
  })) as never);
  const { World, store } = around([deal]);
  store.set(cameFrom('deal'), { kind: 'deal', order: ['name'] });
  const row = { id: 'd2', name: 'Second deal' };
  render(
    <World>
      <Breadcrumb kind={deal} row={isOpenedThere ? { ...row, ...later } : row} />
    </World>,
  );
  await waitFor(() => expect(beside).toHaveBeenCalled());

  isIn = false;
  see(store, 'deal', [{ ...row, ...later }]);
  expect(await neighbours(store, 'deal', 'd2')).toMatchObject({ after: next });
  jest.restoreAllMocks();
});
