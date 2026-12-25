import { styled } from '@linaria/react';
import { Temporal } from 'temporal-polyfill';
import { type Nullable } from 'twenty-shared/types';
import { SKELETON_HEIGHT_SIZES } from 'twenty-ui/primitives/feedback';
import { themeCssVariables } from 'twenty-ui/theme';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { SkeletonLine } from '@/ui/feedback/skeleton/components/SkeletonLine';
import { DATE_PICKER_CONTAINER_WIDTH } from '@/ui/input/components/internal/date/constants/DatePickerContainerWidth';
import { useUserTimezone } from '@/ui/input/components/internal/date/hooks/useUserTimezone';
import { getDatePickerWeekStartOrThrow } from '@/ui/input/components/internal/date/utils/getDatePickerWeekStartOrThrow';
import { weeksOfMonth } from '@/ui/input/components/internal/date/utils/weeksOfMonth';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

const HEAD_HEIGHT = 76;
const WEEK_HEIGHT = 38;
const DATE_PICKER_SKELETON_PADDING = 16;
const DATE_PICKER_SKELETON_BORDER_RADIUS = 2;
const DATE_PICKER_SKELETON_ROW_COUNT = 4;

const StyledFallback = styled.div`
  align-items: center;
  background: ${themeCssVariables.background.secondary};
  border-radius: ${themeCssVariables.border.radius.md};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.tertiary};
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  justify-content: center;
  padding: ${themeCssVariables.spacing[4]};
  width: ${DATE_PICKER_CONTAINER_WIDTH}px;
`;

/** As high as the line under a calendar that empties it. */
export const StyledClearPlace = styled.div`
  height: 41px;
`;

type DatePickerLoadingFallbackProps = {
  /** The day that the calendar will show, or nothing when that is today. */
  day: Nullable<string>;
};

/** Stands in the place of a calendar, and is as high as that. Else a box near the edge of the screen would move when it comes. */
export const DatePickerLoadingFallback = ({
  day,
}: DatePickerLoadingFallbackProps) => {
  const { userTimezone } = useUserTimezone();
  const weeks = weeksOfMonth(
    day ? Temporal.PlainDate.from(day) : Temporal.Now.plainDateISO(userTimezone),
    getDatePickerWeekStartOrThrow(
      useAtomStateValue(currentWorkspaceMemberState)?.calendarStartDay,
    ),
  );

  return (
    <StyledFallback style={{ height: HEAD_HEIGHT + weeks * WEEK_HEIGHT }}>
      {Array.from({ length: DATE_PICKER_SKELETON_ROW_COUNT }, (_, index) => (
        <SkeletonLine
          key={index}
          width={DATE_PICKER_CONTAINER_WIDTH - DATE_PICKER_SKELETON_PADDING}
          height={SKELETON_HEIGHT_SIZES.l}
          borderRadius={DATE_PICKER_SKELETON_BORDER_RADIUS}
        />
      ))}
    </StyledFallback>
  );
};
