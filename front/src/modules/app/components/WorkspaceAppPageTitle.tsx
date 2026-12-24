import { useLingui } from '@lingui/react/macro';
import { matchPath, useLocation } from 'react-router-dom';

import { APP_NAME } from '@/app/constants/AppName';
import { useSettingsNavigationItems } from '@/settings/hooks/useSettingsNavigationItems';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { areas } from '~/areas/all';
import { SETTINGS } from '~/areas/routes';
import { word } from '~/areas/word';

/** The tab is called what the menu calls the page, until the page says something of its own. */
export const WorkspaceAppPageTitle = () => {
  const { pathname } = useLocation();
  const { t } = useLingui();
  const isAt = (address: string) =>
    matchPath({ path: address, end: false }, pathname) !== null;

  const page = areas
    .flatMap(({ addresses = [] }) => addresses)
    .find(({ named, address }) => named && isAt(address));
  const line = useSettingsNavigationItems()
    .flatMap(({ items }) => items)
    .find(({ path }) => path && isAt(SETTINGS + path))?.label;

  return (
    <PageTitle
      title={line ? t`${line} - Settings` : word(page?.named?.label ?? APP_NAME)}
    />
  );
};
