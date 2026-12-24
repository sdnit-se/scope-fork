import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { doNotTranslate } from 'twenty-shared/i18n';
import { NavigationMenuItemType } from 'twenty-shared/types';
import { LightIconButton } from 'twenty-ui/components/input';
import { IconPlus, IconTool } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

import { useEnterLayoutCustomizationMode } from '@/layout-customization/hooks/useEnterLayoutCustomizationMode';
import { isLayoutCustomizationModeEnabledState } from '@/layout-customization/states/isLayoutCustomizationModeEnabledState';
import { selectedNavigationMenuItemIdInEditModeState } from '@/navigation-menu-item/common/states/selectedNavigationMenuItemIdInEditModeState';
import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { preloadNavigationMenuItemDndKit } from '@/navigation-menu-item/display/dnd/preloadNavigationMenuItemDndKit';
import { useNavigationMenuItems } from '@/navigation-menu-item/display/hooks/useNavigationMenuItems';
import { NavigationMenuItemSection } from '@/navigation-menu-item/display/sections/components/NavigationMenuItemSection';
import { WorkspaceSectionListReadOnly } from '@/navigation-menu-item/display/sections/workspace/components/WorkspaceSectionListReadOnly';
import { useShown } from '@/navigation-menu-item/display/shown';
import { NavigationMenuItemAddDropdown } from '@/navigation-menu-item/edit/components/NavigationMenuItemAddDropdown';
import { WorkspaceSectionAddMenuItemButton } from '@/navigation-menu-item/edit/components/WorkspaceSectionAddMenuItemButton';
import { CustomiseMenuDropdown } from '@/navigation-menu-item/menu-choice/components/CustomiseMenuDropdown';
import { takenAwayState } from '@/navigation-menu-item/menu-choice/states/takenAwayState';
import { useHasPermissionFlag } from '@/settings/roles/hooks/useHasPermissionFlag';
import { useNavigationSection } from '@/ui/navigation/navigation-drawer/hooks/useNavigationSection';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { PermissionFlagType } from '~/types/old';

const WorkspaceSectionListDndKit = lazy(() =>
  import('@/navigation-menu-item/display/sections/workspace/components/WorkspaceSectionListDndKit').then(
    (module) => ({ default: module.WorkspaceSectionListDndKit }),
  ),
);

const StyledGapOffset = styled.div`
  margin-top: calc(-1 * ${themeCssVariables.betweenSiblingsGap});
`;

const StyledRightIcons = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
`;

const StyledWhileLoading = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[1]};
`;

/** The menu that everybody has, without what somebody has taken away for themselves. */
export const WorkspaceSection = () => {
  const { t } = useLingui();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const shown = useShown();
  const { topLevelItems, folderChildrenById } =
    useNavigationMenuItems('workspace');
  const { ids: takenAway } = useAtomStateValue(takenAwayState);
  const { enterLayoutCustomizationMode } = useEnterLayoutCustomizationMode();
  const mayArrange = useHasPermissionFlag(PermissionFlagType.LAYOUTS);
  const isArranging = useAtomStateValue(isLayoutCustomizationModeEnabledState);
  const [selected, setSelected] = useAtomState(
    selectedNavigationMenuItemIdInEditModeState,
  );
  const {
    isNavigationSectionOpen,
    openNavigationSection,
    toggleNavigationSection,
  } = useNavigationSection(doNotTranslate('Workspace'));

  // Whoever arranges a list or a record sees it beside the menu.
  const select = (item: NavigationMenuItem) => {
    setSelected(item.id);
    const to = shown(item)?.to;
    if (to && item.type !== NavigationMenuItemType.LINK) navigate(to);
  };
  const rightIcons = isArranging ? (
    <NavigationMenuItemAddDropdown
      instanceId="workspace-header"
      position={0}
      onOpen={openNavigationSection}
    >
      <LightIconButton emphasis="subtle" size="sm" aria-label={t`Add`}>
        <IconPlus />
      </LightIconButton>
    </NavigationMenuItemAddDropdown>
  ) : (
    <>
      <CustomiseMenuDropdown topLevelItems={topLevelItems} />
      {mayArrange && (
        <div onMouseEnter={preloadNavigationMenuItemDndKit}>
          <LightIconButton
            emphasis="subtle"
            size="sm"
            onClick={(event) => {
              event.stopPropagation();
              enterLayoutCustomizationMode();
            }}
            aria-label={t`Edit navigation`}
          >
            <IconTool />
          </LightIconButton>
        </div>
      )}
    </>
  );

  return (
    <NavigationMenuItemSection
      title={t`Workspace`}
      isOpen={isNavigationSectionOpen}
      onToggle={toggleNavigationSection}
      rightIcon={
        isMobile ? undefined : <StyledRightIcons>{rightIcons}</StyledRightIcons>
      }
      alwaysShowRightIcon={isArranging}
      contentWrapper={(children) => (
        <StyledGapOffset>{children}</StyledGapOffset>
      )}
    >
      {isArranging ? (
        <Suspense
          fallback={
            <StyledWhileLoading>
              <WorkspaceSectionListReadOnly
                filteredItems={topLevelItems}
                folderChildrenById={folderChildrenById}
              />
              <WorkspaceSectionAddMenuItemButton />
            </StyledWhileLoading>
          }
        >
          <WorkspaceSectionListDndKit
            filteredItems={topLevelItems}
            folderChildrenById={folderChildrenById}
            getEditModeProps={(item) => ({
              isSelectedInEditMode: selected === item.id,
              onEditModeClick: () => select(item),
            })}
            onNavigationMenuItemClick={select}
          />
        </Suspense>
      ) : (
        <WorkspaceSectionListReadOnly
          filteredItems={topLevelItems.filter(
            ({ id }) => !takenAway.includes(id),
          )}
          folderChildrenById={folderChildrenById}
        />
      )}
    </NavigationMenuItemSection>
  );
};
