import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useRef } from 'react';
import { type Temporal } from 'temporal-polyfill';
import { themeCssVariables } from 'twenty-ui/theme';

import { InputSorry } from '@/ui/field/input/components/InputSorry';
import { CalendarBelow } from '@/ui/input/components/internal/date/components/CalendarBelow';
import { TimeZoneAbbreviation } from '@/ui/input/components/internal/date/components/TimeZoneAbbreviation';
import { TypedLine } from '@/ui/input/components/internal/date/components/TypedLine';
import { DATE_PICKER_CONTAINER_WIDTH } from '@/ui/input/components/internal/date/constants/DatePickerContainerWidth';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';

const StyledZone = styled.div`
  position: absolute;
  right: ${themeCssVariables.spacing[2]};
  top: ${themeCssVariables.spacing[2]};
`;

type Moment = Temporal.ZonedDateTime | null | undefined;

type DateTimeInputProps = {
  instanceId: string;
  /** What stands in the box, as it is typed: a day, a time, or both. */
  text: string;
  /** What stands in the box for the time alone. */
  time: string;
  /** The moment that it says, or nothing when it says none. */
  at: Moment;
  /** Whether somebody has begun to type it already, on the cell. */
  isBegun: boolean;
  /** What is wrong with it. */
  sorry?: string;
  onType: (text: string) => void;
  onTypeTime: (time: string) => void;
  onPick: (day: string) => void;
  onClear: () => void;
  onEnter: (at: Moment) => void;
  onEscape: (at: Moment) => void;
  onTab: (at: Moment) => void;
  onShiftTab: (at: Moment) => void;
  onClickOutside: (event: MouseEvent | TouchEvent, at: Moment) => void;
};

/** A day and a time of it, typed together in one box, or the time in its own and the day picked in the calendar under them. */
export const DateTimeInput = ({
  instanceId,
  text,
  time,
  at,
  isBegun,
  sorry,
  onType,
  onTypeTime,
  onPick,
  onClear,
  ...leaving
}: DateTimeInputProps) => {
  const { t } = useLingui();
  const box = useRef<HTMLDivElement>(null);
  useRegisterInputEvents({
    focusId: instanceId,
    inputRef: box,
    inputValue: at,
    ...leaving,
  });

  return (
    <div ref={box} style={{ position: 'relative', width: DATE_PICKER_CONTAINER_WIDTH }}>
      <TypedLine
        label={t`Date and time`}
        text={text}
        isWrong={sorry !== undefined}
        opens={isBegun ? 'atEnd' : 'marked'}
        onType={onType}
      />
      {at && (
        <StyledZone>
          <TimeZoneAbbreviation instant={at.toInstant()} />
        </StyledZone>
      )}
      <TypedLine label={t`Time`} text={time} onType={onTypeTime} />
      <InputSorry sorry={sorry} />
      <CalendarBelow
        instanceId={instanceId}
        plainDateString={at?.toPlainDate().toString() ?? null}
        onPick={onPick}
        onClear={onClear}
      />
    </div>
  );
};
