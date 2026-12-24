import { useLingui } from '@lingui/react/macro';
import { doNotTranslate } from 'twenty-shared/i18n';

import { useIdentifyActiveNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useIdentifyActiveNavigationMenuItems';
import { NavigationMenuItemSection } from '@/navigation-menu-item/display/sections/components/NavigationMenuItemSection';
import { KindIcon } from '@/records/KindIcon';
import { many, useKind } from '@/records/kinds';
import { NavigationDrawerItem } from '@/ui/navigation/navigation-drawer/components/NavigationDrawerItem';
import { useNavigationSection } from '@/ui/navigation/navigation-drawer/hooks/useNavigationSection';
import { word } from '~/areas/word';

/** The list one is at, when no line of the menu leads there. */
export const NavigationDrawerOpenedSection = () => {
  const { t } = useLingui();
  const { kindForOpenedSection } = useIdentifyActiveNavigationMenuItems();
  const kind = useKind(kindForOpenedSection);
  const { isNavigationSectionOpen, toggleNavigationSection } =
    useNavigationSection(doNotTranslate('ObjectsWorkspace'));

  return (
    kind && (
      <NavigationMenuItemSection
        title={t`Opened`}
        isOpen={isNavigationSectionOpen}
        onToggle={toggleNavigationSection}
      >
        <NavigationDrawerItem
          label={word(kind.words)}
          to={`/objects/${many(kind.name)}`}
          Icon={() => <KindIcon kind={kind} />}
          active
        />
      </NavigationMenuItemSection>
    )
  );
};
