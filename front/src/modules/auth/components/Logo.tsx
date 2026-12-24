import { APP_NAME } from '@/app/constants/AppName';
import { useRedirectToDefaultDomain } from '@/domain-manager/hooks/useRedirectToDefaultDomain';
import { UndecoratedLink } from '@/ui/navigation/link/components/UndecoratedLink/UndecoratedLink';
import { styled } from '@linaria/react';
import { isNonEmptyString } from '@sniptt/guards';
import { AppPath } from 'twenty-shared/types';
import { getImageAbsoluteURI } from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';
import { REACT_APP_SERVER_BASE_URL } from '~/config';

type LogoProps = {
  primaryLogo?: string | null;
  secondaryLogo?: string | null;
  placeholder?: string | null;
  onClick?: () => void;
  to?: AppPath;
};

const StyledContainer = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[3]};
  margin-block: ${themeCssVariables.spacing[4]};
`;

const StyledWordmark = styled.img`
  display: block;
  height: ${themeCssVariables.spacing[10]};
`;

const StyledWorkspaceLogo = styled.img`
  border-radius: ${themeCssVariables.border.radius.sm};
  height: ${themeCssVariables.spacing[9]};
  object-fit: contain;
  width: ${themeCssVariables.spacing[9]};
`;

export const Logo = ({
  primaryLogo,
  secondaryLogo,
  placeholder,
  onClick,
  to = AppPath.SignInUp,
}: LogoProps) => {
  const { redirectToDefaultDomain } = useRedirectToDefaultDomain();
  const workspaceLogo = primaryLogo ?? secondaryLogo;

  return (
    <StyledContainer onClick={onClick}>
      {!isNonEmptyString(primaryLogo) && (
        <UndecoratedLink to={to} onClick={() => redirectToDefaultDomain()}>
          <StyledWordmark src="/images/scope/scope.svg" alt={APP_NAME} />
        </UndecoratedLink>
      )}
      {isNonEmptyString(workspaceLogo) && (
        <StyledWorkspaceLogo
          src={getImageAbsoluteURI({
            imageUrl: workspaceLogo,
            baseUrl: REACT_APP_SERVER_BASE_URL,
          })}
          alt={placeholder ?? ''}
        />
      )}
    </StyledContainer>
  );
};
