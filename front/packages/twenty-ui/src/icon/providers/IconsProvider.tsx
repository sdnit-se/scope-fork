import { type JSX, useCallback, useState } from 'react';

import {
  IconsContext,
  WantAllIconsContext,
} from '@ui/icon/internal/IconsContext';
import * as usual from '@ui/icon/providers/internal/UsualIcons';
import { type IconComponent } from '@ui/icon/types/IconComponent';

type Icons = Record<string, IconComponent>;

let all: Promise<Icons> | undefined;
// Six thousand of them weigh as much as a third of the program, so they come when one is asked for by a name that is not among the usual.
const loadAll = () =>
  (all ??= import('./internal/AllIcons').then(({ ALL_ICONS }) => ALL_ICONS));

type IconsProviderProps = {
  children: JSX.Element;
};

export const IconsProvider = ({ children }: IconsProviderProps) => {
  const [icons, setIcons] = useState<Icons>({ ...usual });
  const wantAll = useCallback(() => void loadAll().then(setIcons), []);

  return (
    <WantAllIconsContext.Provider value={wantAll}>
      <IconsContext.Provider value={icons}>{children}</IconsContext.Provider>
    </WantAllIconsContext.Provider>
  );
};
