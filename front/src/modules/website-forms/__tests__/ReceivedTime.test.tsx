import { act, render } from '@testing-library/react';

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

it('goes on counting on a page that stays open', () => {
  jest.useFakeTimers({ now: new Date('2026-12-30T13:30') });
  const { container } = render(<ReceivedTime value="2026-12-30T14:00" />);
  expect(container.textContent).toBe('in 30 minutes');
  act(() => void jest.advanceTimersByTime(25 * 60_000));
  expect(container.textContent).toBe('in 5 minutes');
});
