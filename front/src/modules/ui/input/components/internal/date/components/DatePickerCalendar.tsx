import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useDates } from '@/localization/hooks/useDates';
import { getDatePickerWeekStartOrThrow } from '@/ui/input/components/internal/date/utils/getDatePickerWeekStartOrThrow';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react';
import { useState } from 'react';
import { DatePicker, type DatePickerProps } from 'twenty-ui/components/input';

type DatePickerCalendarProps = {
  value: string | null;
  /** The month of this day shows while none is picked. */
  today: string;
  onSelect?: (date: string) => void;
  renderHeader?: DatePickerProps['renderHeader'];
  loadingFallback?: DatePickerProps['loadingFallback'];
};

export const DatePickerCalendar = ({
  value,
  today,
  onSelect,
  renderHeader,
  loadingFallback,
}: DatePickerCalendarProps) => {
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const localeCatalog = useDates();
  const { i18n } = useLingui();
  const [su, mo, tu, we, th, fr, sa] = ([0, 1, 2, 3, 4, 5, 6] as const).map(
    (day) => localeCatalog.localize.day(day, { width: 'short' }),
  );
  const referenceDate = value ?? today;
  const [calendarState, setCalendarState] = useState({
    referenceDate,
    viewedMonth: referenceDate.slice(0, 7),
  });
  if (calendarState.referenceDate !== referenceDate) {
    setCalendarState({ referenceDate, viewedMonth: referenceDate.slice(0, 7) });
  }

  return (
    <DatePicker
      aria-label={t`Choose a date`}
      value={value}
      onValueChange={() => undefined}
      onValueSelect={onSelect}
      viewedMonth={calendarState.viewedMonth}
      onViewedMonthChange={(viewedMonth) =>
        setCalendarState({ referenceDate, viewedMonth })
      }
      weekStart={getDatePickerWeekStartOrThrow(
        currentWorkspaceMember?.calendarStartDay,
      )}
      locale={i18n.locale}
      dateNames={localeCatalog}
      weekdayLabels={[su, mo, tu, we, th, fr, sa]}
      previousMonthLabel={t`Previous`}
      nextMonthLabel={t`Next`}
      monthLabel={t`Month`}
      yearLabel={t`Year`}
      isKeyboardNavigationDisabled
      renderHeader={renderHeader}
      loadingFallback={loadingFallback}
    />
  );
};
