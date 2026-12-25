import { useContext } from 'react';
import { Temporal } from 'temporal-polyfill';

import { DateFormat } from '@/localization/constants/DateFormat';
import { TimeFormat } from '@/localization/constants/TimeFormat';
import {
  dayFrom,
  momentFrom,
  timeFrom,
} from '@/ui/input/components/internal/date/utils/readDate';
import { UserContext } from '@/users/contexts/UserContext';

const two = (number: number) => String(number).padStart(2, '0');

/**
 * How a day and a time stand in the box where whoever is signed in types one, and what they mean by what they type there. `ahead` is for when
 * something was: how many months from now that can be at most.
 */
export const useTypedDates = (ahead?: number) => {
  const { dateFormat, timeFormat, timeZone } = useContext(UserContext);
  const now = Temporal.Now.zonedDateTimeISO(timeZone);
  const today = now.toPlainDate();
  const reader = {
    today,
    latest: ahead === undefined ? undefined : today.add({ months: ahead }),
    isMonthFirst: dateFormat === DateFormat.MONTH_FIRST,
  };

  const writeDay = (day: Temporal.PlainDate) => {
    const [year, month, date] = [day.year, two(day.month), two(day.day)];
    if (dateFormat === DateFormat.YEAR_FIRST) return `${year}-${month}-${date}`;

    return dateFormat === DateFormat.DAY_FIRST
      ? `${date}/${month}/${year}`
      : `${month}/${date}/${year}`;
  };
  const writeTime = ({ hour, minute }: { hour: number; minute: number }) =>
    timeFormat === TimeFormat.HOUR_12
      ? `${two(hour % 12 || 12)}:${two(minute)} ${hour < 12 ? 'AM' : 'PM'}`
      : `${two(hour)}:${two(minute)}`;

  return {
    now,
    writeDay,
    writeTime,
    writeMoment: (at: Temporal.ZonedDateTime) =>
      `${writeDay(at.toPlainDate())} ${writeTime(at)}`,
    readDay: (typed: string) => dayFrom(typed, reader),
    readTime: timeFrom,
    /** Of a moment that only says its day or its time, the rest is as in `at`. */
    readMoment: (typed: string, at: Temporal.ZonedDateTime) =>
      momentFrom(typed, at.toPlainDateTime(), reader),
  };
};
