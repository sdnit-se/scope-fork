import { styled } from '@linaria/react';
import { createContext, type ReactNode, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledBlock = styled.section`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-width: 0;
  width: 100%;
`;

const StyledHead = styled.header`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  height: ${themeCssVariables.spacing[6]};
  padding: ${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[4]} 0;
`;

const StyledTitle = styled.h2`
  color: ${themeCssVariables.font.color.primary};
  flex: 1;
  font-size: ${themeCssVariables.font.size.md};
  font-weight: ${themeCssVariables.font.weight.medium};
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  user-select: none;
  white-space: nowrap;
`;

const StyledActions = styled.div`
  align-items: center;
  display: flex;
`;

const StyledContent = styled.div<{ isTitled: boolean }>`
  flex: 1;
  min-width: 0;
  padding: ${({ isTitled }) =>
      isTitled ? themeCssVariables.spacing[3] : themeCssVariables.spacing[2]}
    ${themeCssVariables.spacing[4]} ${themeCssVariables.spacing[2]};
`;

const PlaceContext = createContext<HTMLElement | null>(null);

/** What a block has to do beside its title. Without a title there is no room for it. */
export const Actions = ({ children }: { children: ReactNode }) => {
  const place = useContext(PlaceContext);

  return place && createPortal(children, place);
};

type BlockFrameProps = { name: string; title?: string; children: ReactNode };

export const BlockFrame = ({ name, title, children }: BlockFrameProps) => {
  const [place, setPlace] = useState<HTMLElement | null>(null);

  return (
    <StyledBlock data-block={name}>
      {title !== undefined && (
        <StyledHead>
          <StyledTitle>{title}</StyledTitle>
          <StyledActions ref={setPlace} />
        </StyledHead>
      )}
      <StyledContent isTitled={title !== undefined}>
        <PlaceContext.Provider value={place}>{children}</PlaceContext.Provider>
      </StyledContent>
    </StyledBlock>
  );
};
