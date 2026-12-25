import { render, screen, waitFor } from '@testing-library/react';
import { type Find } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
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
