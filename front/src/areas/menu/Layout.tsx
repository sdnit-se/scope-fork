import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { useNavigate } from 'react-router-dom';
import { AppPath, SettingsPath } from 'twenty-shared/types';
import { getSettingsPath } from 'twenty-shared/utils';
import { Section } from 'twenty-ui/components/layout';
import {
  IconCompass,
  IconPencil,
  IconPerspective,
  IconTable,
} from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';

import { useEnterLayoutCustomizationMode } from '@/layout-customization/hooks/useEnterLayoutCustomizationMode';
import { navigationMenuItemsSelector } from '@/navigation-menu-item/common/states/navigationMenuItemsSelector';
import { pagesState } from '@/records/page/pages';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsStatsGrid } from '@/settings/components/SettingsStatsGrid';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { viewsSelector } from '@/views/states/selectors/viewsSelector';

/** Where somebody begins to arrange the menu and the pages, and sees how much there is of them. */
const Layout = () => {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { enterLayoutCustomizationMode } = useEnterLayoutCustomizationMode();
  const items = useAtomStateValue(navigationMenuItemsSelector);
  const views = useAtomStateValue(viewsSelector);
  const pages = useAtomValue(pagesState);

  return (
    <SettingsPageLayout
      title={t`Layout`}
      links={[
        {
          children: t`Workspace`,
          href: getSettingsPath(SettingsPath.General),
        },
        { children: t`Layout` },
      ]}
    >
      <SettingsPageContainer>
        <Section.Root>
          <Section.Header
            title={t`Customize layout`}
            description={t`Customize how your workspace looks.`}
          />
          <div>
            <Button
              size="sm"
              startIcon={<IconPencil />}
              onClick={() =>
                enterLayoutCustomizationMode() && navigate(AppPath.Index)
              }
              variant="solid"
              color="accent"
            >
              {t`Customize`}
            </Button>
          </div>
        </Section.Root>
        <Section.Root>
          <Section.Header title={t`Overview`} />
          <SettingsStatsGrid
            columns={[
              [
                {
                  Icon: IconCompass,
                  label: t`Sidebar items`,
                  value: items.length,
                },
              ],
              [{ Icon: IconTable, label: t`Views`, value: views.length }],
              [{ Icon: IconPerspective, label: t`Pages`, value: pages.length }],
            ]}
          />
        </Section.Root>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

export default Layout;
