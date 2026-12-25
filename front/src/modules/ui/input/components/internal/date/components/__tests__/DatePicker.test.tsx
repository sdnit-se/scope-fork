import { render, screen } from '@testing-library/react';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { around } from '@/records/__tests__/cell';
import { DatePicker } from '@/ui/input/components/internal/date/components/DatePicker';

// It fetches its library when it shows, which nothing here can.
jest.mock(
  '@/ui/input/components/internal/date/components/DatePickerCalendar',
  () => ({
    DatePickerCalendar: ({ today }: { today: string }) => <p>{today}</p>,
  }),
);

afterEach(() => jest.restoreAllMocks());

it.each([
  ['Asia/Tokyo', '2026-12-01'],
  ['America/New_York', '2026-11-30'],
])('opens at the day that it is in %s, for whoever has chosen that', (timeZone, day) => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-30T16:00:00Z'));
  const { store, World } = around([]);
  store.set(currentWorkspaceMemberState.atom, { timeZone } as never);
  render(
    <DatePicker instanceId="day" plainDateString={null} onPick={() => {}} />,
    { wrapper: World },
  );
  expect(screen.getByText(day)).toBeVisible();
});
