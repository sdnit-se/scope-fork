import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { type FallbackProps } from 'react-error-boundary';
import { Status } from 'twenty-ui/primitives/data-display';
import { Tooltip } from 'twenty-ui/primitives/surfaces';

import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';

const StyledFailed = styled.div`
  display: flex;
  justify-content: center;
`;

/** What stands in the place of a block that cannot be shown, with why when somebody points at it. */
export const Failed = ({ error }: FallbackProps) => {
  const errorMessage = error instanceof Error ? error.message : String(error);

  return (
    <StyledFailed>
      <Tooltip delay={TooltipDelay.mediumDelay} content={errorMessage}>
        <div>
          <Status color="red">{t`This cannot be shown`}</Status>
        </div>
      </Tooltip>
    </StyledFailed>
  );
};
