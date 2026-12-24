import { CommandMenuDropdownAtCursor } from '@/command-menu-item/components/CommandMenuDropdownAtCursor';
import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { CommandMenuItemRenderer } from '@/command-menu-item/display/components/CommandMenuItemRenderer';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { useLingui } from '@lingui/react/macro';
import { useContext } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconLayoutSidebarRightExpand } from 'twenty-ui/icon';

export const RecordIndexCommandMenuDropdown = () => {
  const { t } = useLingui();
  const { buttons } = useContext(CommandMenuContext);
  const workspaceSurface = useWorkspaceSurface();
  const shouldShowMoreActions = workspaceSurface.type === 'main';

  const { openSidePanelMenu } = useSidePanelMenu();

  return (
    <CommandMenuDropdownAtCursor>
      {buttons
        .filter(({ place }) => place === 'records')
        .map((button) => (
          <CommandMenuItemRenderer button={button} key={button.name} />
        ))}
      {shouldShowMoreActions && (
        <Dropdown.ActionItem
          startIcon={<IconLayoutSidebarRightExpand />}
          onClick={() => openSidePanelMenu()}
        >
          {t`More actions`}
        </Dropdown.ActionItem>
      )}
    </CommandMenuDropdownAtCursor>
  );
};
