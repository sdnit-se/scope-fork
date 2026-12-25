import { CommandMenuOpenContainer } from '@/command-menu/components/CommandMenuOpenContainer';
import { isSidePanelOpenedState } from '@/side-panel/states/isSidePanelOpenedState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { styled } from '@linaria/react';

import { AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { soon } from '~/utils/soon';

const SidePanelRouter = soon(
  () =>
    import('@/side-panel/components/SidePanelRouter').then((it) => ({
      default: it.SidePanelRouter,
    })),
  null,
);

const StyledCommandMenuMobileFullScreenContainer = styled.div`
  height: 100%;
  width: 100%;
`;

export const CommandMenuForMobile = () => {
  const isSidePanelOpened = useAtomStateValue(isSidePanelOpenedState);

  return (
    <AnimatePresence>
      {isSidePanelOpened && (
        <>
          {createPortal(
            <StyledCommandMenuMobileFullScreenContainer>
              <CommandMenuOpenContainer>
                <SidePanelRouter />
              </CommandMenuOpenContainer>
            </StyledCommandMenuMobileFullScreenContainer>,
            document.body,
          )}
        </>
      )}
    </AnimatePresence>
  );
};
