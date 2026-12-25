import { styled } from '@linaria/react';
import { type ReactNode } from 'react';
import { Key } from 'ts-key-enum';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';

const Whole = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;

  & > main {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: ${themeCssVariables.spacing[3]};
  }

  & > footer {
    align-items: center;
    border-top: 1px solid ${themeCssVariables.border.color.light};
    display: flex;
    gap: ${themeCssVariables.spacing[2]};
    justify-content: flex-end;
    padding: ${themeCssVariables.spacing[2]};
  }
`;

export const Label = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  font-size: ${themeCssVariables.font.size.sm};
  padding: ${themeCssVariables.spacing[2]} 0 ${themeCssVariables.spacing[1]};
`;

/** One field with its name, and the value beside it. */
export const Pair = styled.div`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.sm};
  display: grid;
  gap: ${themeCssVariables.spacing[2]};
  grid-template-columns: 40% minmax(0, 1fr) 20px;
  min-height: 28px;

  & > span:first-child {
    align-items: center;
    color: ${themeCssVariables.font.color.tertiary};
    display: flex;
    gap: ${themeCssVariables.spacing[1]};
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }

  & > button {
    align-items: center;
    background: none;
    border: none;
    color: ${themeCssVariables.font.color.tertiary};
    cursor: pointer;
    display: flex;
    padding: 0;
  }

  & > div {
    align-items: center;
    border-radius: ${themeCssVariables.border.radius.sm};
    display: flex;
    min-height: 24px;
    min-width: 0;
    overflow: hidden;
    padding: 0 ${themeCssVariables.spacing[1]};
  }

  & > div[data-edits] {
    cursor: pointer;
  }

  & > div[data-edits]:hover {
    background: ${themeCssVariables.background.transparent.light};
  }

  & > div[data-new] {
    background: ${themeCssVariables.accent.quaternary};
  }
`;

type BesideProps = { children: ReactNode; does: string; isReady: boolean; onDo: () => void; more?: ReactNode; /** What else the button is, such as one that takes what is typed. */ how?: object };

/** A page beside the list that ends with one thing to do, by the button or with Ctrl+Enter. */
export const Beside = ({ children, does, isReady, onDo, more, how }: BesideProps) => {
  useHotkeysOnFocusedElement({ keys: ['ctrl+enter', 'meta+enter'], callback: () => isReady && onDo(), focusId: SIDE_PANEL_FOCUS_ID, dependencies: [isReady, onDo] });
  return (
    <Whole>
      <main>{children}</main>
      <footer>
        {more}
        <Button size="sm" variant="solid" color="accent" disabled={!isReady} {...how} onClick={onDo} aria-keyshortcuts={`${Key.Control}+${Key.Enter}`}>
          {does}
        </Button>
      </footer>
    </Whole>
  );
};
