import { styled } from '@linaria/react';
import { CommandMenuComponentInstanceContext } from '@/command-menu/states/contexts/CommandMenuComponentInstanceContext';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { SIDE_PANEL_COMPONENT_INSTANCE_ID } from '@/side-panel/constants/SidePanelComponentInstanceId';
import { ContextStoreComponentInstanceContext } from '@/context-store/states/contexts/ContextStoreComponentInstanceContext';

const StyledSidePanelContainer = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  max-height: 100%;
  min-height: 0;
`;

type SidePanelContainerProps = {
  children: React.ReactNode;
};

export const SidePanelContainer = ({ children }: SidePanelContainerProps) => (
  <ContextStoreComponentInstanceContext.Provider
    value={{ instanceId: MAIN_CONTEXT_STORE_INSTANCE_ID }}
  >
    <CommandMenuComponentInstanceContext.Provider
      value={{ instanceId: SIDE_PANEL_COMPONENT_INSTANCE_ID }}
    >
      <StyledSidePanelContainer>{children}</StyledSidePanelContainer>
    </CommandMenuComponentInstanceContext.Provider>
  </ContextStoreComponentInstanceContext.Provider>
);
