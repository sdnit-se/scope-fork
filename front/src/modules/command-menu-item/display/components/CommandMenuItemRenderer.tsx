import { styled } from '@linaria/react';
import { useContext } from 'react';
import { Loader } from 'twenty-ui/primitives/feedback';

import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { CommandMenuDropdownActionItem } from '@/command-menu-item/display/components/CommandMenuDropdownActionItem';
import { CommandMenuItemButtonHotkeyEffect } from '@/command-menu-item/display/components/CommandMenuItemButtonHotkeyEffect';
import { useButton } from '@/command-menu-item/hooks/useButton';
import { CommandMenuButton } from '@/command-menu/components/CommandMenuButton';
import { CommandMenuItem } from '@/command-menu/components/CommandMenuItem';
import { SelectableListItem } from '@/ui/layout/selectable-list/components/SelectableListItem';
import { type Button } from '~/areas/area';

const StyledPreviewWrapper = styled.div`
  cursor: not-allowed;

  & * {
    pointer-events: none;
  }
`;

type Shown = { button: Button; hidesText?: boolean };

const AboveThePage = ({ button, hidesText }: Shown) => {
  const { isInPreviewMode, commandMenuContextApi } =
    useContext(CommandMenuContext);
  const { label, text, keys, isAtWork, press } = useButton(button);
  const shown = (
    <CommandMenuButton
      label={label}
      text={hidesText ? undefined : text}
      keys={keys}
      Icon={button.Icon}
      isAtWork={isAtWork}
      isMain={button.isMain}
      onClick={press}
    />
  );
  if (isInPreviewMode)
    return <StyledPreviewWrapper>{shown}</StyledPreviewWrapper>;

  return (
    <>
      {button.keys?.length === 1 &&
        !isAtWork &&
        !commandMenuContextApi.isInSidePanel && (
          <CommandMenuItemButtonHotkeyEffect
            keys={button.keys[0]}
            onPress={press}
          />
        )}
      {shown}
    </>
  );
};

const InTheList = ({ button }: Shown) => {
  const { label, keys, isAtWork, press } = useButton(button);

  return (
    <SelectableListItem
      itemId={button.name}
      onEnter={() => !isAtWork && press()}
    >
      <CommandMenuItem
        id={button.name}
        Icon={button.Icon}
        label={label}
        onClick={isAtWork ? undefined : press}
        hotKeys={keys}
        hasSubMenu={button.opens}
        disabled={isAtWork}
        RightComponent={isAtWork ? <Loader /> : undefined}
      />
    </SelectableListItem>
  );
};

const WAYS = {
  button: AboveThePage,
  listItem: InTheList,
  dropdownItem: CommandMenuDropdownActionItem,
};

/** A button, in the way of the place it stands in. */
export const CommandMenuItemRenderer = (shown: Shown) => {
  const Way = WAYS[useContext(CommandMenuContext).displayType];

  return <Way {...shown} />;
};
