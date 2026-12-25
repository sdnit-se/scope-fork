import { SelectOptionIcon } from '@/ui/input/components/SelectOptionIcon';
import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { usePinnedCommandMenuItemsInlineLayout } from '@/command-menu-item/display/hooks/usePinnedCommandMenuItemsInlineLayout';
import { useSidePanelFooterPinnedItemsAvailableWidth } from '@/command-menu-item/hooks/useSidePanelFooterPinnedItemsAvailableWidth';
import { sidePanelWidgetFooterCommandMenuItemsState } from '@/ui/layout/side-panel/states/sidePanelWidgetFooterCommandMenuItemsState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useContext } from 'react';
import { isNonEmptyArray } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';
import { SidePanelOptionsDropdown } from '@/side-panel/components/SidePanelOptionsDropdown';
import { getSidePanelCommandMenuDropdownIdFromCommandMenuId } from '@/command-menu-item/utils/getSidePanelCommandMenuDropdownIdFromCommandMenuId';
import { CommandMenuComponentInstanceContext } from '@/command-menu/states/contexts/CommandMenuComponentInstanceContext';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { CommandMenuDropdownActionItem } from '@/command-menu-item/display/components/CommandMenuDropdownActionItem';
import { aboveThePage } from '~/areas/buttons';

export const RecordPageSidePanelCommandMenuDropdown = () => {
  const { buttons } = useContext(CommandMenuContext);

  const commandMenuId = useAvailableComponentInstanceIdOrThrow(
    CommandMenuComponentInstanceContext,
  );
  const dropdownId =
    getSidePanelCommandMenuDropdownIdFromCommandMenuId(commandMenuId);

  const sidePanelWidgetFooterCommandMenuItems = useAtomStateValue(
    sidePanelWidgetFooterCommandMenuItemsState,
  );

  const dropdownWidgetCommandMenuItems =
    sidePanelWidgetFooterCommandMenuItems.filter(
      (commandMenuItem) => commandMenuItem.isPinned === false,
    );

  const availableWidth = useSidePanelFooterPinnedItemsAvailableWidth();

  const { fitting } = usePinnedCommandMenuItemsInlineLayout({
    buttons: aboveThePage(buttons),
    layoutKey: 'side-panel-footer',
    containerWidth: availableWidth,
  });

  // A widget owning the footer hides the pinned buttons and leaves their measurements stale, so list every pinned item here.
  const hasPinnedWidgetCommandMenuItems =
    sidePanelWidgetFooterCommandMenuItems.some(
      (commandMenuItem) => commandMenuItem.isPinned !== false,
    );

  const listed = buttons.filter(
    (button) =>
      button.place === 'records' &&
      (hasPinnedWidgetCommandMenuItems || !fitting.includes(button)),
  );

  return (
    <SidePanelOptionsDropdown dropdownId={dropdownId}>
      {dropdownWidgetCommandMenuItems.map((commandMenuItem) => (
        <Dropdown.ActionItem
          key={commandMenuItem.id}
          startIcon={<SelectOptionIcon Icon={commandMenuItem.Icon} />}
          onClick={() => commandMenuItem.onClick()}
        >
          {commandMenuItem.label}
        </Dropdown.ActionItem>
      ))}
      {isNonEmptyArray(dropdownWidgetCommandMenuItems) && listed.length > 0 && (
        <Dropdown.Separator />
      )}
      {listed.map((button) => (
        <CommandMenuDropdownActionItem button={button} key={button.name} />
      ))}
    </SidePanelOptionsDropdown>
  );
};
