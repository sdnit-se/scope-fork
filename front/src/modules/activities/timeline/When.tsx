import { styled } from '@linaria/react';

import { useDateTimeFormat } from '@/localization/hooks/useDateTimeFormat';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { MOBILE_VIEWPORT, themeCssVariables } from 'twenty-ui/theme';
import { dateLocaleState } from '@/localization/states/dateLocaleState';
import { beautifyPastDateRelativeToNow } from '~/utils/date-utils';
import { formatDateTimeString } from '@/object-record/record-field/ui/utils/formatDateTimeString';

const StyledWhen = styled.div`
  @media (max-width: ${MOBILE_VIEWPORT}px) {
    display: none;
  }
  color: ${themeCssVariables.font.color.tertiary};
  padding: 0 ${themeCssVariables.spacing[1]};
  white-space: nowrap;
`;

type WhenProps = {
  at: string;
};

export const When = ({ at }: WhenProps) => {
  const { dateFormat, timeFormat, timeZone } = useDateTimeFormat();
  const { localeCatalog } = useAtomStateValue(dateLocaleState);

  const ago = beautifyPastDateRelativeToNow(at, localeCatalog);
  const exactly = formatDateTimeString({
    value: at,
    timeZone,
    dateFormat,
    timeFormat,
    localeCatalog,
  });

  return (
    <Tooltip content={exactly} delay={TooltipDelay.mediumDelay} side="left">
      <StyledWhen tabIndex={0}>{ago}</StyledWhen>
    </Tooltip>
  );
};
