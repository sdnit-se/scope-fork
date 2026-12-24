import { useLocation } from 'react-router-dom';

import { isSettingsPath } from '~/utils/isSettingsPath';

export const useIsLayoutCustomizationAllowedOnCurrentPage = () => {
  const { pathname } = useLocation();

  return !isSettingsPath(pathname);
};
