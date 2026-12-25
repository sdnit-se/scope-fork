import { useContext, useEffect, useRef } from 'react';

import { Icon123 } from '@ui/icon/components/TablerIcons';
import {
  IconsContext,
  WantAllIconsContext,
} from '@ui/icon/internal/IconsContext';

export const useIcons = () => {
  const icons = useContext(IconsContext);
  const wantAll = useContext(WantAllIconsContext);
  const defaultIcon = Icon123;
  const isMissing = useRef(false);

  useEffect(() => {
    if (isMissing.current) wantAll();
    isMissing.current = false;
  });

  const getIcons = () => {
    isMissing.current = true;

    return icons;
  };

  const getIcon = (iconKey?: string | null, customDefaultIcon?: string) => {
    if (iconKey && !(iconKey in icons)) isMissing.current = true;

    return (
      icons[iconKey ?? ''] || icons[customDefaultIcon ?? ''] || defaultIcon
    );
  };

  return { getIcons, getIcon };
};
