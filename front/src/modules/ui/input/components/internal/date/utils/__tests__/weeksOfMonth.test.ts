import { Temporal } from 'temporal-polyfill';

import { weeksOfMonth } from '@/ui/input/components/internal/date/utils/weeksOfMonth';

it.each([
  ['2026-12-24', 1, 5],
  ['2026-08-31', 1, 6],
  ['2027-02-01', 1, 4],
  ['2027-02-01', 0, 5],
])('of %s, in weeks that begin with day %i, there are %i', (day, start, weeks) => {
  expect(weeksOfMonth(Temporal.PlainDate.from(day), start)).toBe(weeks);
});
