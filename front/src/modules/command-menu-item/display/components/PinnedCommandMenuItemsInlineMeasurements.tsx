import { styled } from '@linaria/react';

import { PINNED_COMMAND_MENU_ITEMS_GAP } from '@/command-menu-item/display/constants/PinnedCommandMenuItemsGap';
import { CommandMenuButton } from '@/command-menu/components/CommandMenuButton';
import { NodeDimension } from '@/ui/utilities/dimensions/components/NodeDimension';
import { type Button } from '~/areas/area';
import { word } from '~/areas/word';

const StyledHiddenMeasurementsContainer = styled.div`
  display: flex;
  gap: ${PINNED_COMMAND_MENU_ITEMS_GAP}px;
  pointer-events: none;
  position: absolute;
  top: -9999px;
  visibility: hidden;
`;

/** The buttons once more, out of sight, for how wide each is. */
export const PinnedCommandMenuItemsInlineMeasurements = ({
  buttons,
  hidesText,
  onWidth,
}: {
  buttons: Button[];
  hidesText: (name: string) => boolean;
  onWidth: (name: string) => (size: { width: number }) => void;
}) => (
  <StyledHiddenMeasurementsContainer aria-hidden>
    {buttons.map(({ name, label, text, Icon }) => (
      <NodeDimension key={name} onDimensionChange={onWidth(name)}>
        <CommandMenuButton
          label={word(label)}
          text={hidesText(name) || !text ? undefined : word(text)}
          Icon={Icon}
        />
      </NodeDimension>
    ))}
  </StyledHiddenMeasurementsContainer>
);
