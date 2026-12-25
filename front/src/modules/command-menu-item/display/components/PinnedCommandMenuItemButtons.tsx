import { CommandMenuItemContainerType } from '@/command-menu-item/types/CommandMenuItemContainerType';
import { CommandMenuItemRenderer } from '@/command-menu-item/display/components/CommandMenuItemRenderer';
import { CommandMenuContext } from '@/command-menu-item/contexts/CommandMenuContext';
import { PinnedCommandMenuItemsInlineMeasurements } from '@/command-menu-item/display/components/PinnedCommandMenuItemsInlineMeasurements';
import { PINNED_COMMAND_MENU_ITEMS_GAP } from '@/command-menu-item/display/constants/PinnedCommandMenuItemsGap';
import { usePinnedCommandMenuItemsInlineLayout } from '@/command-menu-item/display/hooks/usePinnedCommandMenuItemsInlineLayout';
import { NodeDimension } from '@/ui/utilities/dimensions/components/NodeDimension';
import { styled } from '@linaria/react';
import { motion } from 'framer-motion';
import { useContext } from 'react';
import { useTheme } from 'twenty-ui/theme';
import { useIsMobile } from 'twenty-ui/utilities';

import { aboveThePage } from '~/areas/buttons';

const StyledCommandMenuItemContainer = styled(motion.div)`
  align-items: center;
  display: flex;
  justify-content: center;
`;

const StyledWrapper = styled.div`
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
`;

const StyledContainer = styled.div`
  display: flex;
  justify-content: flex-end;
  min-width: 0;
  width: 100%;
`;

const StyledItemsContainer = styled.div<{ shouldReverse: boolean }>`
  display: flex;
  flex-direction: ${({ shouldReverse }) =>
    shouldReverse ? 'row-reverse' : 'row'};
  gap: ${PINNED_COMMAND_MENU_ITEMS_GAP}px;
  max-width: 100%;
  min-width: 0;
  overflow: hidden;
`;

/** The buttons that stand above a page or below a record in the panel, as many as there is room for. */
export const PinnedCommandMenuItemButtons = ({
  containerWidth,
}: {
  /** The room there is. The row then shrinks to fit, so that what stands beside it stays close. */
  containerWidth?: number;
}) => {
  const theme = useTheme();
  const { buttons, containerType } = useContext(CommandMenuContext);
  const isMobile = useIsMobile();
  const isBelow =
    containerType === CommandMenuItemContainerType.SidePanelFooter;
  const shown = aboveThePage(buttons);

  // A title stands beside those above a page, so on a phone they are icons alone. Below a record one has room for its text.
  const withText = shown.find(({ text }) => text !== undefined)?.name;
  const hidesText = (name: string) => (isBelow ? name !== withText : isMobile);

  const { fitting, others, onRoom, onWidth } =
    usePinnedCommandMenuItemsInlineLayout({
      buttons: shown,
      layoutKey: isBelow ? 'side-panel-footer' : 'page-header',
      containerWidth,
    });

  // Those with a text come last, which is to the right below a record and to the left above a page.
  const hasText = ({ name, text }: (typeof shown)[number]) =>
    text !== undefined && !hidesText(name);
  const row = (
    <StyledItemsContainer shouldReverse={!isBelow}>
      {[
        ...fitting.filter((button) => !hasText(button)),
        ...fitting.filter(hasText),
      ].map((button) => (
        <StyledCommandMenuItemContainer
          key={button.name}
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 'unset', opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{
            duration: theme.animation.duration.instant,
            ease: 'easeInOut',
          }}
        >
          <CommandMenuItemRenderer
            button={button}
            hidesText={hidesText(button.name)}
          />
        </StyledCommandMenuItemContainer>
      ))}
    </StyledItemsContainer>
  );

  return (
    <>
      <PinnedCommandMenuItemsInlineMeasurements
        buttons={[...fitting, ...others]}
        hidesText={hidesText}
        onWidth={onWidth}
      />
      {containerWidth === undefined ? (
        <StyledWrapper>
          <NodeDimension onDimensionChange={onRoom}>
            <StyledContainer>{row}</StyledContainer>
          </NodeDimension>
        </StyledWrapper>
      ) : (
        row
      )}
    </>
  );
};
