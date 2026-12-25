import { Temporal } from 'temporal-polyfill';

import {
  dayFrom,
  momentFrom,
  timeFrom,
} from '@/ui/input/components/internal/date/utils/readDate';

const today = Temporal.PlainDate.from('2026-12-25');
const reader = { today, isMonthFirst: false };
const now = Temporal.PlainDateTime.from('2026-12-25T14:37');

it.each([
  ['24/12', '2026-12-24'],
  ['24.12', '2026-12-24'],
  ['24.12.2026', '2026-12-24'],
  ['24/12/2026', '2026-12-24'],
  ['24/12 2026', '2026-12-24'],
  ['24/12-2026', undefined],
  ['24/12/26', '2026-12-24'],
  ['24-12-2026', '2026-12-24'],
  ['2026-12-24', '2026-12-24'],
  ['2026-12-2', '2026-12-02'],
  ['20261224', '2026-12-24'],
  ['261224', '2026-12-24'],
  ['24 dec', '2026-12-24'],
  ['24:e december', '2026-12-24'],
  ['24 Dec. 2026', '2026-12-24'],
  ['Dec 24, 2026', '2026-12-24'],
  ['1 maj', '2027-05-01'],
  ['idag', '2026-12-25'],
  ['i morgon', '2026-12-26'],
  ['Imorgon', '2026-12-26'],
  ['igår', '2026-12-24'],
  // The one that is closest, whichever year that is.
  ['15/1', '2027-01-15'],
  ['1/11', '2026-11-01'],
  ['29/2/2028', '2028-02-29'],
  ['31/2', undefined],
  ['12/24', undefined],
  // Two that each could be meant.
  ['26-12-24', undefined],
  ['12-24', undefined],
  ['0830', undefined],
  ['24', undefined],
  ['24 december nästa år', undefined],
  ['', null],
])('reads the day %s', (typed, is) => {
  expect(dayFrom(typed, reader)?.toString() ?? dayFrom(typed, reader)).toBe(is);
});

it('reads a day with the month first for whoever writes it so', () => {
  const american = { today, isMonthFirst: true };
  expect(String(dayFrom('12/24/2026', american))).toBe('2026-12-24');
  expect(String(dayFrom('24.12.2026', american))).toBe('2026-12-24');
});

it.each([
  ['8:30', '08:30:00'],
  ['8.30', '08:30:00'],
  ['0830', '08:30:00'],
  ['830', '08:30:00'],
  ['kl 9', '09:00:00'],
  ['kl. 9.15', '09:15:00'],
  ['8:30 PM', '20:30:00'],
  ['12:05 am', '00:05:00'],
  ['25:00', undefined],
  ['8:75', undefined],
  ['13 pm', undefined],
  ['kl', undefined],
  ['', null],
])('reads the time %s', (typed, is) => {
  expect(timeFrom(typed)?.toString() ?? timeFrom(typed)).toBe(is);
});

it.each([
  ['24/12 0830', '2026-12-24T08:30:00'],
  ['2026-12-24 08:30', '2026-12-24T08:30:00'],
  ['2026-12-24T08:30', '2026-12-24T08:30:00'],
  ['24/12/2026 8.30', '2026-12-24T08:30:00'],
  ['24 dec 8:30', '2026-12-24T08:30:00'],
  ['24 dec 2026 kl 8.30', '2026-12-24T08:30:00'],
  ['imorgon 9', '2026-12-26T09:00:00'],
  ['imorgon kl 9', '2026-12-26T09:00:00'],
  ['0830', '2026-12-25T08:30:00'],
  ['12/24/2026 08:30 AM', undefined],
  // The time stays when only the day is written. The year is no time of day.
  ['24/12', '2026-12-24T14:37:00'],
  ['24 dec 2026', '2026-12-24T14:37:00'],
  // The eighth of October, or ten past eight.
  ['8.10', undefined],
  ['9', undefined],
  ['imorgon 25', undefined],
  ['', null],
])('reads the moment %s', (typed, is) => {
  const read = momentFrom(typed, now, reader);
  expect(read?.toString() ?? read).toBe(is);
});
