import { localInstant, slotOf } from '../format.ts';

it('offers the time that a mail is planned for when somebody moves it, by the clock in Stockholm', () => {
  expect(slotOf(new Date('2026-12-25T13:30:00Z'))).toEqual({ day: '2026-12-25', hour: '14:30' });
  expect(slotOf(new Date('2026-07-01T22:30:00Z'))).toEqual({ day: '2026-07-02', hour: '00:30' });

  const { day, hour } = slotOf(new Date('2026-12-25T13:30:00Z'));

  expect(localInstant(day, hour).toISOString()).toBe('2026-12-25T13:30:00.000Z');
});
