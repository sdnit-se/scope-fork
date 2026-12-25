import { act, render, screen } from '@testing-library/react';
import { scope, type Total } from 'scope';

import { around, field, kind } from '@/records/__tests__/cell';
import { Chart } from '~/areas/dashboards/Chart';
import { type Chart as ChartBlock } from '~/areas/dashboards/layout';

// Only a browser can load it, and bars do without.
jest.mock('d3-shape', () => ({
  arc: () => {
    const path = Object.assign(() => '', {
      centroid: () => [0, 0],
      innerRadius: () => path,
      outerRadius: () => path,
    });
    return path;
  },
  pie: () => {
    const slices = Object.assign(
      (points: object[]) => points.map((data) => ({ data, value: 1 })),
      { value: () => slices, sort: () => slices, padAngle: () => slices },
    );
    return slices;
  },
}));

const deal = kind('deal', [
  field('stage', {
    type: 'choice',
    choices: [
      { is: 'won', words: 'Won' },
      { is: 'lost', words: 'Lost' },
    ],
  }),
  field('closes', { type: 'date' }),
  field('amount', { type: 'money' }),
]);

/** A chart on the screen, what it has asked, and answering that. */
const shown = (first: Partial<ChartBlock> & { ask: Total }) => {
  jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
  globalThis.ResizeObserver = class {
    constructor(private readonly sees: () => void) {}
    observe = () => this.sees();
    disconnect = () => undefined;
    unobserve = () => undefined;
  } as never;
  const asked: { ask: Total; answer: (...groups: object[]) => Promise<void> }[] = [];
  jest.spyOn(scope, 'act').mockImplementation(((_: string, ask: Total) =>
    new Promise((resolve) => {
      asked.push({
        ask,
        answer: (...groups) =>
          act(async () => resolve({ answer: { groups, rests: [] } })),
      });
    })) as never);
  jest.spyOn(scope, 'watch').mockImplementation(((
    ask: () => Promise<unknown>,
    show: (answer: unknown) => void,
  ) => {
    void ask().then(show);
    return () => undefined;
  }) as never);
  const { World } = around([deal]);
  const at = { row: 0, column: 0, rows: 5, columns: 6 };
  const screenOf = (chart: Partial<ChartBlock> & { ask: Total }) => (
    <Chart chart={{ id: 'c', type: 'chart', title: '', at, looks: 'bars', ...chart }} />
  );
  const { rerender } = render(screenOf(first), { wrapper: World });

  return {
    asked,
    last: () => asked[asked.length - 1],
    change: (chart: Partial<ChartBlock> & { ask: Total }) => rerender(screenOf(chart)),
  };
};

afterEach(() => jest.restoreAllMocks());

it('counts all of them for a number that began as bars', async () => {
  const { last } = shown({ looks: 'number', ask: { kind: 'deal', by: 'stage', then: 'closes', then_per: 'month' } });
  expect(last().ask).toEqual({ kind: 'deal' });
  await last().answer({ key: null, count: 7 });
  expect(screen.getByText('7')).toBeVisible();
});

it('divides a pie once, and says which currency it is of', async () => {
  const { last } = shown({ looks: 'pie', skip_empty: true, ask: { kind: 'deal', by: 'stage', then: 'closes', then_per: 'month', sum: ['amount'] } });
  expect(last().ask).toEqual({ kind: 'deal', by: 'stage', sum: ['amount'] });
  await last().answer({ key: 'won', count: 1, amount: { SEK: 900, EUR: 50 } }, { key: 'lost', count: 1, amount: { SEK: 100 } });
  expect(screen.getByLabelText('Vunnen')).toBeInTheDocument();
  expect(screen.getByText('Bara SEK visas. Det finns också belopp i EUR.')).toBeVisible();
});

it('waits for the new answer when it is divided by something else, and keeps the old one while only the period changes', async () => {
  const { last, change } = shown({ ask: { kind: 'deal', by: 'stage' } });
  await last().answer({ key: 'won', count: 3 });
  expect(screen.getByLabelText('Vunnen')).toBeInTheDocument();
  change({ ask: { kind: 'deal', by: 'stage', where: { field: 'closes', from: 'week', before: 'week+1w' } } });
  expect(screen.getByLabelText('Vunnen')).toBeInTheDocument();
  change({ ask: { kind: 'deal', by: 'closes', per: 'month' } });
  expect(screen.queryByLabelText('Vunnen')).toBeNull();
  await last().answer({ key: '2026-12-01', count: 3 });
  expect(screen.getByLabelText('december 2026')).toBeInTheDocument();
});

it('draws what comes after there was nothing to draw', async () => {
  const { last, change } = shown({ ask: { kind: 'deal', by: 'stage' } });
  await last().answer();
  expect(screen.getByText('Ingen data')).toBeVisible();
  change({ ask: { kind: 'deal', by: 'stage', where: { field: 'closes', from: 'week' } } });
  await last().answer({ key: 'won', count: 3 });
  expect(screen.getByLabelText('Vunnen')).toBeInTheDocument();
});
