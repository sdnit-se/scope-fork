import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { themeCssVariables } from 'twenty-ui/theme';

import { SOURCE_URL } from '~/config';

const StyledFoot = styled.footer`
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  font-family: ${themeCssVariables.font.family};
  font-size: ${themeCssVariables.font.size.sm};
  gap: ${themeCssVariables.spacing[2]};

  a {
    color: inherit;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }
`;

/** What anybody may read before they come in: how the company treats what it knows about them, if it has said so, and the program itself. */
export const Foot = () => {
  const { t } = useLingui();
  const [hasPolicy, setHasPolicy] = useState(false);

  useEffect(() => {
    // It leads to another site, which is not to hear of it until somebody goes there.
    void fetch('/privacy', { redirect: 'manual' }).then(
      ({ type }) => setHasPolicy(type === 'opaqueredirect'),
      () => {},
    );
  }, []);

  return (
    <StyledFoot>
      {hasPolicy && (
        <>
          <a href="/privacy" target="_blank" rel="noopener noreferrer">
            {t`Privacy Policy`}
          </a>
          <span aria-hidden>·</span>
        </>
      )}
      <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
        {t`Source code`}
      </a>
    </StyledFoot>
  );
};
