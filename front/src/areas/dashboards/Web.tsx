import { useLingui } from '@lingui/react/macro';
import { styled } from '@linaria/react';
import { getSafeUrl, isHttpUrl } from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';

import { StyledSaid } from '~/areas/dashboards/Chart';
import { type Web as WebBlock } from '~/areas/dashboards/layout';

const StyledFrame = styled.iframe`
  border: none;
  border-radius: ${themeCssVariables.border.radius.sm};
  height: 100%;
  width: 100%;
`;

/** A page from somewhere else, which can do nothing here. */
export const Web = ({ web }: { web: WebBlock }) => {
  const { t } = useLingui();
  const address = web.address ? getSafeUrl(web.address) : undefined;

  return address && isHttpUrl(address) ? (
    <StyledFrame
      src={address}
      title={web.title}
      sandbox="allow-scripts allow-forms allow-popups allow-same-origin"
      allow="encrypted-media"
      allowFullScreen
    />
  ) : (
    <StyledSaid>{t`Fill in an address that begins with https://.`}</StyledSaid>
  );
};
