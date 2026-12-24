import { type Field, type Total } from 'scope';

import { testFor } from '~/areas/dashboards/ask';
import { figuresOf, type Group, wholeOf } from '~/areas/dashboards/figures';
import { type Chart } from '~/areas/dashboards/layout';

const words = {
  locale: 'sv-SE',
  none: 'Ej inställt',
  yes: 'Ja',
  no: 'Nej',
  word: (text: string) => (text === 'Won' ? 'Vunnen' : text),
};
const field = (type: Field['type'], more: Partial<Field> = {}) =>
  ({ name: 'it', words: 'It', type, ...more }) as Field;
const stage = field('choice', {
  choices: [
    { is: 'meeting', words: 'Meeting', color: 'sky' },
    { is: 'won', words: 'Won', color: 'green' },
    { is: 'old', words: 'Old', retired: true },
  ],
});
const drawn = (
  groups: Partial<Group>[],
  ask: Partial<Total>,
  more: Partial<Chart> = {},
  by: Field = stage,
  then?: Field,
) => {
  const { points, series, leftOut } = figuresOf(
    groups.map((group) => ({ key: null, count: 0, ...group })),
    { looks: 'bars', ask: { kind: 'deal', ...ask }, ...more },
    by,
    then,
    words,
  );

  return {
    points: points.map(({ label, values }) => [label, ...values]),
    series: series.map(({ label }) => label),
    colors: series.map(({ color }) => color),
    leftOut,
  };
};

describe('figuresOf', () => {
  it('shows every choice in its order, also one that nobody has, and what has none last', () => {
    expect(
      drawn([{ count: 2 }, { key: 'won', count: 3 }], { by: 'stage' }).points,
    ).toEqual([
      ['Meeting', 0],
      ['Vunnen', 3],
      ['Ej inställt', 2],
    ]);
    expect(
      drawn(
        [{ count: 2 }, { key: 'old', count: 1 }, { key: 'won', count: 3 }],
        { by: 'stage' },
        { skip_empty: true, order: '-value' },
      ).points,
    ).toEqual([
      ['Vunnen', 3],
      ['Old', 1],
    ]);
  });

  it('fills the months where nothing happened, and adds up as it goes', () => {
    const months = [
      { key: '2026-11-01', count: 2 },
      { key: '2027-02-01', count: 1 },
    ];
    const ask = { by: 'closes', per: 'month' } as const;
    expect(drawn(months, ask, { running: true }, field('date')).points).toEqual(
      [
        ['november 2026', 2],
        ['december 2026', 2],
        ['januari 2027', 2],
        ['februari 2027', 3],
      ],
    );
    expect(
      drawn(months, ask, { skip_empty: true }, field('date')).points,
    ).toHaveLength(2);
  });

  it('draws two currencies beside each other and never as one', () => {
    const two = drawn(
      [
        { key: 'won', count: 2, amount: { SEK: 100, EUR: 7 } },
        { key: 'meeting', count: 1, amount: { SEK: 40 } },
      ],
      { by: 'stage', sum: ['amount'] },
    );
    expect(two.series).toEqual(['SEK', 'EUR']);
    expect(two.points).toEqual([
      ['Meeting', 40, 0],
      ['Vunnen', 100, 7],
    ]);
    expect(
      wholeOf([{ key: null, count: 3, amount: { EUR: 7, SEK: 140 } }], {
        kind: 'deal',
        sum: ['amount'],
      }),
    ).toEqual([
      ['SEK', 140],
      ['EUR', 7],
    ]);
  });

  it('divides by a second field, each part in the colour of its choice', () => {
    const [asa, bo] = [
      { id: '1', name: 'Åsa' },
      { id: '2', name: 'Bo' },
    ];
    const groups = [
      { key: asa, then: 'won', count: 2 },
      { key: asa, then: 'meeting', count: 1 },
      { key: bo, then: 'won', count: 4 },
    ];
    const ask = { by: 'owner', then: 'stage' };
    expect(drawn(groups, ask, {}, field('link'), stage)).toEqual({
      points: [
        ['Bo', 0, 4],
        ['Åsa', 1, 2],
      ],
      series: ['Meeting', 'Vunnen'],
      colors: ['sky', 'green'],
      leftOut: false,
    });
    expect(
      drawn(groups, ask, { then_order: ['won'] }, field('link'), stage).series,
    ).toEqual(['Vunnen', 'Meeting']);
  });

  it('stops at a hundred and says so', () => {
    const many = Array.from({ length: 120 }, (_, at) => ({
      key: `c${at}`,
      count: 1,
    }));
    const chart = drawn(many, { by: 'name' }, {}, field('text'));
    expect(chart.points).toHaveLength(100);
    expect(chart.leftOut).toBe(true);
  });
});

describe('testFor', () => {
  it('asks for exactly the records behind a bar', () => {
    const closes = { kind: 'deal', by: 'closes' };
    expect(testFor({ ...closes, per: 'quarter' }, '2026-10-01')).toEqual({
      field: 'closes',
      from: '2026-10-01',
      before: '2027-01-01',
    });
    expect(testFor({ ...closes, per: 'weekday' }, 1)).toBeUndefined();
    const owner = { kind: 'deal', by: 'owner' };
    expect(testFor(owner, { id: '1', name: 'Åsa' })).toEqual({
      field: 'owner',
      is: '1',
    });
    expect(testFor(owner, null)).toEqual({ field: 'owner', empty: true });
  });
});
