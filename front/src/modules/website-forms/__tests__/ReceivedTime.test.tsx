import { render } from '@testing-library/react';

import { ReceivedTime } from '@/website-forms/SubmissionParts';

afterEach(() => jest.useRealTimers());

const said = (now: string, value: string) => {
  jest.useFakeTimers({ now: new Date(now) });
  return render(<ReceivedTime value={value} />).container.textContent;
};

it.each([
  // 33 hours before New Year's Day begins, and 39 hours before it is over.
  ['2026-12-30T15:00', '2027-01-01T00:00', 'in 2 days'],
  ['2026-12-30T09:00', '2026-12-31T23:59', 'tomorrow'],
  ['2026-12-30T15:00', '2027-01-04T00:00', 'in 5 days'],
  ['2026-12-31T09:00', '2027-01-01T08:00', 'in 23 hours'],
  // A deal that was to close yesterday has only a day.
  ['2027-01-01T20:00', '2026-12-31', 'yesterday'],
  ['2027-01-05T08:00', '2027-01-03T23:00', '2 days ago'],
])('at %s it says of %s: %s', (now, value, words) => {
  expect(said(now, value)).toBe(words);
});
