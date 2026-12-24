import { styled } from '@linaria/react';

import { InformationBannerMaintenance } from '@/information-banner/components/maintenance/InformationBannerMaintenance';
import { InformationBannerNewVersion } from '@/information-banner/components/new-version/InformationBannerNewVersion';

const StyledInformationBannerWrapper = styled.div`
  position: relative;

  &:empty {
    height: 0;
  }
`;

export const InformationBannerWrapper = () => (
  <StyledInformationBannerWrapper>
    <InformationBannerMaintenance />
    <InformationBannerNewVersion />
  </StyledInformationBannerWrapper>
);
