import { type Temporal } from 'temporal-polyfill';

/** How many lines of a calendar the month of a day takes. `weekStart` is the day that a week begins with, where 0 is Sunday. */
export const weeksOfMonth = (day: Temporal.PlainDate, weekStart: number) => {
  const { dayOfWeek, daysInMonth } = day.with({ day: 1 });

  return Math.ceil((((dayOfWeek - weekStart + 7) % 7) + daysInMonth) / 7);
};
