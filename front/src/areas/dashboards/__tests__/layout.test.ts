import {
  type Block,
  hasPeriod,
  inPeriod,
  keptPeriod,
  layoutOf,
  PERIODS,
} from '~/areas/dashboards/layout';
import { ticksOf } from '~/areas/dashboards/scale';

const at = { row: 0, column: 0, rows: 1, columns: 1 };
const page = (...tests: object[]) => ({
  tabs: [
    {
      id: 't',
      title: '',
      blocks: tests.map((where): Block => ({
        id: '1',
        type: 'chart',
        title: '',
        at,
        looks: 'number',
        ask: { kind: 'deal', where },
      })),
    },
  ],
});

describe('periods', () => {
  const week = { field: 'made_at', ...PERIODS.this_week };

  it('knows the period that all charts have, and none when they differ', () => {
    expect(hasPeriod(page({ field: 'due', before: 'now' }))).toBe(false);
    expect(
      keptPeriod(page(week, { all: [{ field: 'state', is: 'done' }, week] })),
    ).toBe('this_week');
    expect(
      keptPeriod(page(week, { field: 'made_at', ...PERIODS.today })),
    ).toBeUndefined();
  });

  it('moves every span that is counted from today, and nothing else', () => {
    const others = [
      { field: 'due', before: 'now' },
      { any: [{ field: 'closes', from: '2027-01-01', before: '2027-02-01' }] },
    ];
    expect(inPeriod({ all: [week, ...others] }, 'last_30_days')).toEqual({
      all: [
        { field: 'made_at', from: 'today-29d', before: 'today+1d' },
        ...others,
      ],
    });
  });
});

describe('layoutOf', () => {
  it('reads what is no layout as an empty one', () => {
    expect([null, {}, { tabs: 'x' }].map(layoutOf)).toEqual(
      Array(3).fill({ tabs: [] }),
    );
    expect(layoutOf({ tabs: [{ title: 'A' }] })).toEqual({
      tabs: [{ id: 'tab-0', title: 'A', blocks: [] }],
    });
  });
});

describe('ticksOf', () => {
  it('counts in round steps from nothing, with room above', () => {
    expect(ticksOf([49], 6).ticks).toEqual([0, 10, 20, 30, 40, 50, 60]);
    expect(ticksOf([-5, 5], 4).first).toBeLessThanOrEqual(-5);
    const between = ticksOf([3], 4, 1, 10).ticks;
    expect([between.at(0), between.at(-1)]).toEqual([1, 10]);
  });
});
