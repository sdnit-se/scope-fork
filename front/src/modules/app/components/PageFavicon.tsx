import { workspacePublicDataState } from '@/auth/states/workspacePublicDataState';
import { Helmet } from '@dr.pogodin/react-helmet';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { getImageAbsoluteURI } from 'twenty-shared/utils';
import { REACT_APP_SERVER_BASE_URL } from '~/config';

export const PageFavicon = () => {
  const workspacePublicData = useAtomStateValue(workspacePublicDataState);
  const logo = workspacePublicData?.logo;
  const favicon = logo
    ? getImageAbsoluteURI({
        imageUrl: logo,
        baseUrl: REACT_APP_SERVER_BASE_URL,
      })
    : null;

  return (
    <Helmet>
      <link rel="icon" href={favicon ?? '/images/scope/mark.svg'} />
    </Helmet>
  );
};
