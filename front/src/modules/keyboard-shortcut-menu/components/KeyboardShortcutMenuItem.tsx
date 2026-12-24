import { useShortcutAccessibleKeyLabels } from '@/ui/navigation/hooks/useShortcutAccessibleKeyLabels';
import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { Fragment } from 'react';
import {
  Shortcut,
  type ShortcutDefinition,
} from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';

const StyledItem = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  flex-direction: row;
  font-weight: ${themeCssVariables.font.weight.regular};
  height: 24px;
  justify-content: space-between;
`;

const StyledShortcuts = styled.span`
  align-items: center;
  display: inline-flex;
  gap: ${themeCssVariables.spacing[1]};
`;

type KeyboardMenuItemProps = {
  label: string;
  /** Any of these does it. */
  shortcuts: readonly ShortcutDefinition[];
};

export const KeyboardMenuItem = ({
  label,
  shortcuts,
}: KeyboardMenuItemProps) => {
  const accessibleKeyLabels = useShortcutAccessibleKeyLabels();

  return (
    <StyledItem>
      {label}
      <StyledShortcuts>
        {shortcuts.map((definition, index) => (
          <Fragment key={index}>
            {index > 0 && t`or`}
            <Shortcut
              shortcut={definition}
              sequenceJoinLabel={t`then`}
              accessibleKeyLabels={accessibleKeyLabels}
            />
          </Fragment>
        ))}
      </StyledShortcuts>
    </StyledItem>
  );
};
