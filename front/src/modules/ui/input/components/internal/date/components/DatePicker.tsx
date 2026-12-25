import { Temporal } from 'temporal-polyfill';
import { type Nullable } from 'twenty-shared/types';

import { DatePickerCalendar } from '@/ui/input/components/internal/date/components/DatePickerCalendar';
import { DatePickerClearButton } from '@/ui/input/components/internal/date/components/DatePickerClearButton';
import { DatePickerHeader } from '@/ui/input/components/internal/date/components/DatePickerHeader';
import { DatePickerLoadingFallback } from '@/ui/input/components/internal/date/components/DatePickerLoadingFallback';
import { StyledDatePickerContainer } from '@/ui/input/components/internal/date/components/StyledDatePickerContainer';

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
}: DatePickerProps) => (
  <StyledDatePickerContainer>
    <DatePickerCalendar
      loadingFallback={<DatePickerLoadingFallback />}
      value={plainDateString ?? null}
      onSelect={onPick}
      renderHeader={(header) => (
        <DatePickerHeader
          instanceId={instanceId}
          date={plainDateString ?? Temporal.Now.plainDateISO().toString()}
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
