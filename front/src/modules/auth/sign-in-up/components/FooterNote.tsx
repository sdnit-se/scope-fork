import { styled } from '@linaria/react';
import { Trans } from '@lingui/react/macro';
import { themeCssVariables } from 'twenty-ui/theme';

import { PRIVACY_POLICY_URL } from '~/config';

const StyledLinksContainer = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  font-size: ${themeCssVariables.font.size.sm};
  gap: ${themeCssVariables.spacing[2]};
  justify-content: center;
  max-width: 100%;
  text-align: center;

  & > a {
    color: inherit;
    overflow-wrap: break-word;
    text-decoration: none;
    text-wrap: balance;

    &:hover {
      text-decoration: underline;
    }
  }
`;

export const FooterNote = () => (
  <StyledLinksContainer>
    {PRIVACY_POLICY_URL && (
      <>
        <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer">
          <Trans>Privacy Policy</Trans>
        </a>
        <span aria-hidden>·</span>
      </>
    )}
    <a
      href="https://github.com/sdnit-se/scope"
      target="_blank"
      rel="noopener noreferrer"
    >
      <Trans>Source code</Trans>
    </a>
  </StyledLinksContainer>
);
