import { Temporal } from 'temporal-polyfill';

export const formatViewedMonthLabel = (
  viewedMonth: string,
  locale: string,
) => {
  const { year, month } = Temporal.PlainYearMonth.from(viewedMonth);

  return new Intl.DateTimeFormat(
    locale,
    { month: 'long', year: 'numeric' },
  ).format(new Date(year, month - 1, 1));
};
