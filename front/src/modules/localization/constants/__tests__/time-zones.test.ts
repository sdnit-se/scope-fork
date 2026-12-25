import { IANA_TIME_ZONES } from 'twenty-shared/constants';

it('offers the time zones by the names that the server knows', () => {
  expect(IANA_TIME_ZONES).toEqual(
    expect.arrayContaining(['Europe/Stockholm', 'Pacific/Auckland', 'UTC']),
  );
  // These are kept apart since, and choosing one of them was refused.
  expect(
    IANA_TIME_ZONES.filter((zone) =>
      ['NZ', 'CET', 'US/Pacific', 'Asia/Calcutta', 'Europe/Kiev'].includes(zone),
    ),
  ).toEqual([]);
});
