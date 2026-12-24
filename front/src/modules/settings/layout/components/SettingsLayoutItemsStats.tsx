import { navigationMenuItemsSelector } from '@/navigation-menu-item/common/states/navigationMenuItemsSelector';
import { pagesState } from '@/records/page/pages';
import { SettingsStatsGrid } from '@/settings/components/SettingsStatsGrid';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { viewsSelector } from '@/views/states/selectors/viewsSelector';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import {
  IconCompass,
  IconPerspective,
  IconTable,
} from 'twenty-ui/icon';

export const SettingsLayoutItemsStats = () => {
  const { t } = useLingui();

  const navigationMenuItems = useAtomStateValue(navigationMenuItemsSelector);
  const views = useAtomStateValue(viewsSelector);
  const pages = useAtomValue(pagesState);

  return (
    <SettingsStatsGrid
      columns={[
        [
          {
            Icon: IconCompass,
            label: t`Sidebar items`,
            value: navigationMenuItems.length.toString(),
          },
        ],
        [
          {
            Icon: IconTable,
            label: t`Views`,
            value: views.length.toString(),
          },
          {
            Icon: IconPerspective,
            label: t`Pages`,
            value: pages.length.toString(),
          },
        ],
        [
        ],
      ]}
    />
  );
};
