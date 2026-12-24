import { styled } from '@linaria/react';
import { type PropsWithChildren } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

import { Foot } from '~/areas/signin/Foot';

const StyledPage = styled.main`
  align-items: center;
  background: ${themeCssVariables.background.secondary};
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: calc(100dvh / var(--t-zoom, 1));
  overflow-y: auto;
  padding: ${themeCssVariables.spacing[10]} ${themeCssVariables.spacing[4]};
  width: 100%;
`;

const StyledMiddle = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.tertiary};
  display: flex;
  flex-direction: column;
  font-family: ${themeCssVariables.font.family};
  font-size: ${themeCssVariables.font.size.md};
  gap: ${themeCssVariables.spacing[4]};
  line-height: ${themeCssVariables.text.lineHeight.lg};
  margin: auto;
  max-width: 100%;
  text-align: center;
  width: 320px;
`;

const StyledWordmark = styled.img`
  display: block;
  height: ${themeCssVariables.spacing[10]};
`;

const StyledTitle = styled.h1`
  color: ${themeCssVariables.font.color.primary};
  font-size: ${themeCssVariables.font.size.xl};
  font-weight: ${themeCssVariables.font.weight.semiBold};
  margin: ${themeCssVariables.spacing[2]} 0;
`;

/** The page around everything that comes before one is in. */
export const Frame = ({
  title,
  children,
}: PropsWithChildren<{ title: string }>) => (
  <StyledPage>
    <StyledMiddle>
      <StyledWordmark src="/images/scope/scope.svg" alt="Scope" />
      <StyledTitle>{title}</StyledTitle>
      {children}
    </StyledMiddle>
    <Foot />
  </StyledPage>
);
