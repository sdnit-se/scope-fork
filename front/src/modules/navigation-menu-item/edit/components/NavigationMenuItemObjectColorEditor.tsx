import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { type ReactNode } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';

import { type NavigationMenuItem } from '@/navigation-menu-item/common/types/NavigationMenuItem';
import { NavigationMenuItemIcon } from '@/navigation-menu-item/display/components/NavigationMenuItemIcon';
import { useShown } from '@/navigation-menu-item/display/shown';
import { useNavigationMenuItemEditController } from '@/navigation-menu-item/edit/hooks/useNavigationMenuItemEditController';
import { ThemeColorPickerMenu } from '@/ui/input/components/ThemeColorPickerMenu';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { NavigationDrawerItemEditingContext } from '@/ui/navigation/navigation-drawer/contexts/NavigationDrawerItemEditingContext';

const StyledIconButton = styled.button`
  align-items: center;
  display: flex;
`;

const StyledPopupScope = styled.div`
  display: contents;
`;

type NavigationMenuItemObjectColorEditorProps = {
  item: NavigationMenuItem;
  children: ReactNode;
};

export const NavigationMenuItemObjectColorEditor = ({
  item,
  children,
}: NavigationMenuItemObjectColorEditorProps) => {
  const { t } = useLingui();
  const shown = useShown()(item);
  const { updateItem } = useNavigationMenuItemEditController('workspace');
  const dropdownId = `navigation-item-${item.id}-color`;

  if (!shown) return children;

  return (
    <NavigationDrawerItemEditingContext.Provider
      value={{
        label: undefined,
        isSelected: false,
        icon: (
          <DropdownRoot dropdownId={dropdownId} type="picker">
            <Dropdown.Trigger
              render={
                <StyledIconButton type="button" aria-label={t`Change color`}>
                  <NavigationMenuItemIcon item={item} shown={shown} />
                </StyledIconButton>
              }
            />
            <DropdownContent side="right" align="start">
              <StyledPopupScope data-click-outside-id={dropdownId}>
                <ThemeColorPickerMenu
                  selectedColor={shown.color}
                  onSelectColor={(color) => void updateItem(item.id, { color })}
                />
              </StyledPopupScope>
            </DropdownContent>
          </DropdownRoot>
        ),
      }}
    >
      {children}
    </NavigationDrawerItemEditingContext.Provider>
  );
};
