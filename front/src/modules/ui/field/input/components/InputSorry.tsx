import { styled } from '@linaria/react';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledSorry = styled.p`
  color: ${themeCssVariables.color.red};
  font-size: ${themeCssVariables.font.size.sm};
  margin: 0;
  max-width: 260px;
  padding: ${themeCssVariables.spacing[1]} ${themeCssVariables.spacing[2]};
`;

/** What is wrong with what stands in a box, under it. */
export const InputSorry = ({ sorry }: { sorry?: string }) =>
  sorry === undefined ? null : <StyledSorry role="alert">{sorry}</StyledSorry>;
