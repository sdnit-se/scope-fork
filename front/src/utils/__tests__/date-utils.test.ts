import { addDays, format, formatDistanceToNow, subDays } from 'date-fns';
import { sv } from 'date-fns/locale';

import {
  beautifyPastDateRelativeToNow,
  isBeforeToday,
  parseDate,
} from '~/utils/date-utils';
import { speak } from '@/localization/language';
import { logError } from '~/utils/logError';

jest.mock('~/utils/logError');
jest.useFakeTimers().setSystemTime(new Date('2024-01-01T00:00:00.000Z'));

describe('parseDate', () => {
  it('should log an error and return empty string when passed an invalid date string', () => {
    expect(() => {
      parseDate('invalid-date-string');
    }).toThrow(
      Error('Invalid date passed to formatPastDate: "invalid-date-string"'),
    );
  });

  it('should log an error and return empty string when passed NaN', () => {
    expect(() => {
      parseDate(NaN);
    }).toThrow(Error('Invalid date passed to formatPastDate: "NaN"'));
  });

  it('should log an error and return empty string when passed invalid Date object', () => {
    expect(() => {
      parseDate(new Date(NaN));
    }).toThrow(Error('Invalid date passed to formatPastDate: "Invalid Date"'));
  });
});

describe('beautifyPastDateRelativeToNow', () => {
  it('should return the correct relative date', () => {
    const mockDate = '2023-01-01';
    const actualDate = new Date(mockDate);
    const expected = formatDistanceToNow(actualDate, { addSuffix: true });

    const result = beautifyPastDateRelativeToNow(mockDate);
    expect(result).toEqual(expected);
  });

  it('should log an error and return empty string when passed an invalid date string', () => {
    const result = beautifyPastDateRelativeToNow('invalid-date-string');

    expect(logError).toHaveBeenCalledWith(
      Error('Invalid date passed to formatPastDate: "invalid-date-string"'),
    );
    expect(result).toEqual('');
  });

  it('should log an error and return empty string when passed NaN', () => {
    const result = beautifyPastDateRelativeToNow(NaN);

    expect(logError).toHaveBeenCalledWith(
      Error('Invalid date passed to formatPastDate: "NaN"'),
    );
    expect(result).toEqual('');
  });

  it('should log an error and return empty string when passed invalid Date object', () => {
    const result = beautifyPastDateRelativeToNow(
      new Date('invalid-date-asdasd'),
    );

    expect(logError).toHaveBeenCalledWith(
      Error('Invalid date passed to formatPastDate: "Invalid Date"'),
    );
    expect(result).toEqual('');
  });
});

describe('Swedish tests', () => {
  beforeAll(() => speak('sv-SE'));
  afterAll(() => speak('en'));

  describe('beautifyPastDateRelativeToNow with Swedish', () => {
    it('should format very recent dates as "now" in Swedish', () => {
      const pastDate = '2023-12-31T23:59:45.000Z'; // 15 seconds ago
      const result = beautifyPastDateRelativeToNow(pastDate, sv);
      expect(result).toBe('nu');
    });

    it('should format 30 seconds ago in Swedish', () => {
      const pastDate = '2023-12-31T23:59:30.000Z'; // 30 seconds ago
      const result = beautifyPastDateRelativeToNow(pastDate, sv);
      expect(result).toBe('en halv minut sedan');
    });

    it('should format minutes ago in Swedish', () => {
      const pastDate = '2023-12-31T23:57:00.000Z'; // 3 minutes ago
      const result = beautifyPastDateRelativeToNow(pastDate, sv);
      expect(result).toBe('tre minuter sedan');
    });

    it('should format hours ago in Swedish', () => {
      const pastDate = '2023-12-31T21:00:00.000Z'; // 3 hours ago
      const result = beautifyPastDateRelativeToNow(pastDate, sv);
      expect(result).toBe('ungefär tre timmar sedan');
    });

    it('should format days ago in Swedish', () => {
      const pastDate = '2023-12-29T00:00:00.000Z'; // 3 days ago
      const result = beautifyPastDateRelativeToNow(pastDate, sv);
      expect(result).toBe('tre dagar sedan');
    });
  });
});

describe('isBeforeToday', () => {
  afterEach(() => jest.setSystemTime(new Date('2024-01-01T00:00:00.000Z')));

  it('ends a day at midnight where the reader is', () => {
    // The first minute of New Year's Day in Stockholm.
    const due = '2026-12-31T23:00:00+00:00';
    jest.setSystemTime(new Date('2027-01-01T22:59:00Z'));
    expect(isBeforeToday(due, 'Europe/Stockholm')).toBe(false);
    expect(isBeforeToday(due, 'America/New_York')).toBe(true);
    jest.setSystemTime(new Date('2027-01-01T23:01:00Z'));
    expect(isBeforeToday(due, 'Europe/Stockholm')).toBe(true);
  });
});
