import { styled } from '@linaria/react';
import { type ReactNode } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledBlock = styled.section`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;
`;

const StyledTitle = styled.h2`
  align-items: center;
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  font-size: ${themeCssVariables.font.size.md};
  font-weight: ${themeCssVariables.font.weight.medium};
  gap: ${themeCssVariables.spacing[1]};
  height: ${themeCssVariables.spacing[6]};
  margin: 0;
  padding: ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[4]} 0;
  user-select: none;
`;

const StyledContent = styled.div<{ isTitled: boolean }>`
  flex: 1;
  min-width: 0;
  padding: ${({ isTitled }) =>
      isTitled ? themeCssVariables.spacing[3] : themeCssVariables.spacing[2]}
    ${themeCssVariables.spacing[4]} ${themeCssVariables.spacing[2]};
`;

type BlockFrameProps = { name: string; title?: string; children: ReactNode };

export const BlockFrame = ({ name, title, children }: BlockFrameProps) => (
  <StyledBlock data-block={name}>
    {title !== undefined && <StyledTitle>{title}</StyledTitle>}
    <StyledContent isTitled={title !== undefined}>{children}</StyledContent>
  </StyledBlock>
);
