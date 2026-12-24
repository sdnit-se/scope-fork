import { scope } from 'scope';
import { CalendarStartDay } from 'twenty-shared/constants';

import { DateFormat } from '@/localization/constants/DateFormat';
import { NumberFormat } from '@/localization/constants/NumberFormat';
import { TimeFormat } from '@/localization/constants/TimeFormat';
import {
  type WorkspaceMemberFormatPreferences,
  workspaceMemberFormatPreferencesState,
} from '@/localization/states/workspaceMemberFormatPreferencesState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useDo } from '~/areas/rows';

const FIELDS = {
  timeZone: 'zone',
  dateFormat: 'dates',
  timeFormat: 'times',
  numberFormat: 'numbers',
  calendarStartDay: 'week',
} as const;

const VALUES = new Map<unknown, string>([
  [DateFormat.MONTH_FIRST, 'month_first'],
  [DateFormat.DAY_FIRST, 'day_first'],
  [DateFormat.YEAR_FIRST, 'year_first'],
  [TimeFormat.HOUR_24, '24'],
  [TimeFormat.HOUR_12, '12'],
  [NumberFormat.COMMAS_AND_DOT, 'comma_dot'],
  [NumberFormat.SPACES_AND_COMMA, 'space_comma'],
  [NumberFormat.DOTS_AND_COMMA, 'dot_comma'],
  [NumberFormat.APOSTROPHE_AND_DOT, 'apostrophe_dot'],
  [CalendarStartDay.MONDAY, 'monday'],
  [CalendarStartDay.SATURDAY, 'saturday'],
  [CalendarStartDay.SUNDAY, 'sunday'],
  // What follows the computer is empty at the server.
  ['SYSTEM', ''],
  ['system', ''],
  [CalendarStartDay.SYSTEM, ''],
]);

/** How dates, times and numbers are written. What is chosen shows itself once the server knows it. */
export const useFormatPreferences = () => {
  const { does } = useDo();

  return {
    formatPreferences: useAtomStateValue(workspaceMemberFormatPreferencesState),
    updateFormatPreference: <K extends keyof WorkspaceMemberFormatPreferences>(
      key: K,
      value: WorkspaceMemberFormatPreferences[K],
    ) =>
      does(() =>
        scope.act('profile.change', {
          [FIELDS[key]]: VALUES.get(value) ?? String(value),
        }),
      ),
  };
};
