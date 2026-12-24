import { formatViewedMonthLabel } from '@/ui/input/components/internal/date/utils/formatViewedMonthLabel';

describe('formatViewedMonthLabel', () => {
  it('names the month and year in the reader’s language', () => {
    expect(formatViewedMonthLabel('2026-01', 'sv-SE')).toBe('januari 2026');
    expect(formatViewedMonthLabel('2026-12', 'en')).toBe('December 2026');
  });
});
