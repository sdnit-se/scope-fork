import { clock } from '~/areas/mailbox/mail';

afterEach(() => jest.useRealTimers());

it('says the year of a mail that did not come this year', () => {
  jest.useFakeTimers({ now: new Date('2027-01-04T08:00') });
  expect(clock('2026-12-30T09:00')).toBe('Dec 30, 2026');
  expect(clock('2027-01-02T09:00')).toBe('Jan 2');
  expect(clock('2027-01-04T07:30')).toMatch(/^0?7:30/);
});
