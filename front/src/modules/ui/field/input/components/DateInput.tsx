import { useLingui } from '@lingui/react/macro';
import { useRef } from 'react';
import { type Temporal } from 'temporal-polyfill';

import { InputSorry } from '@/ui/field/input/components/InputSorry';
import { CalendarBelow } from '@/ui/input/components/internal/date/components/CalendarBelow';
import { TypedLine } from '@/ui/input/components/internal/date/components/TypedLine';
import { DATE_PICKER_CONTAINER_WIDTH } from '@/ui/input/components/internal/date/constants/DatePickerContainerWidth';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';

type Day = Temporal.PlainDate | null | undefined;

export type DateInputProps = {
  instanceId: string;
  /** What stands in the box, as it is typed. */
  text: string;
  /** The day that it says, or nothing when it says none. */
  day: Day;
  /** Whether somebody has begun to type it already, on the cell. */
  isBegun: boolean;
  /** What is wrong with it. */
  sorry?: string;
  onType: (text: string) => void;
  onPick: (day: string) => void;
  onClear: () => void;
  onEnter: (day: Day) => void;
  onEscape: (day: Day) => void;
  onTab: (day: Day) => void;
  onShiftTab: (day: Day) => void;
  onClickOutside: (event: MouseEvent | TouchEvent, day: Day) => void;
};

/** A day, typed in a box or picked in the calendar under it. */
export const DateInput = ({
  instanceId,
  text,
  day,
  isBegun,
  sorry,
  onType,
  onPick,
  onClear,
  ...leaving
}: DateInputProps) => {
  const { t } = useLingui();
  const box = useRef<HTMLDivElement>(null);
  useRegisterInputEvents({
    focusId: instanceId,
    inputRef: box,
    inputValue: day,
    ...leaving,
  });

  return (
    <div ref={box} style={{ width: DATE_PICKER_CONTAINER_WIDTH }}>
      <TypedLine
        label={t`Date`}
        text={text}
        isWrong={sorry !== undefined}
        opens={isBegun ? 'atEnd' : 'marked'}
        onType={onType}
      />
      <InputSorry sorry={sorry} />
      <CalendarBelow
        instanceId={instanceId}
        plainDateString={day?.toString() ?? null}
        onPick={onPick}
        onClear={onClear}
      />
    </div>
  );
};
