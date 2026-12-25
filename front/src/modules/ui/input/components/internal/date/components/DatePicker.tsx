import { Temporal } from 'temporal-polyfill';
import { type Nullable } from 'twenty-shared/types';

import { DatePickerCalendar } from '@/ui/input/components/internal/date/components/DatePickerCalendar';
import { DatePickerClearButton } from '@/ui/input/components/internal/date/components/DatePickerClearButton';
import { DatePickerHeader } from '@/ui/input/components/internal/date/components/DatePickerHeader';
import { DatePickerLoadingFallback } from '@/ui/input/components/internal/date/components/DatePickerLoadingFallback';
import { StyledDatePickerContainer } from '@/ui/input/components/internal/date/components/StyledDatePickerContainer';
import { useUserTimezone } from '@/ui/input/components/internal/date/hooks/useUserTimezone';

type DatePickerProps = {
  instanceId: string;
  /** The day that is marked. Without one none is, and the month of today shows. */
  plainDateString: Nullable<string>;
  onPick: (day: string) => void;
  /** Whether and how it can be emptied. */
  onClear?: () => void;
};

/** A calendar of one month to pick a day in. */
export const DatePicker = ({
  instanceId,
  plainDateString,
  onPick,
  onClear,
}: DatePickerProps) => {
  const { userTimezone } = useUserTimezone();
  const today = Temporal.Now.plainDateISO(userTimezone).toString();

  return (
    <StyledDatePickerContainer>
      <DatePickerCalendar
        loadingFallback={<DatePickerLoadingFallback day={plainDateString} />}
        value={plainDateString ?? null}
        today={today}
        onSelect={onPick}
        renderHeader={(header) => (
          <DatePickerHeader
            instanceId={instanceId}
            date={plainDateString ?? today}
            viewedMonth={header.viewedMonth}
            onChangeMonth={header.onMonthChange}
            onChangeYear={header.onYearChange}
            onAddMonth={header.onNextMonth}
            onSubtractMonth={header.onPreviousMonth}
            prevMonthButtonDisabled={header.isPreviousMonthDisabled}
            nextMonthButtonDisabled={header.isNextMonthDisabled}
          />
        )}
      />
      {onClear && <DatePickerClearButton onClear={onClear} />}
    </StyledDatePickerContainer>
  );
};
