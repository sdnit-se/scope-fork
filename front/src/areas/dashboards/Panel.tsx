import { styled } from '@linaria/react';
import { type ReactNode, useId } from 'react';
import { Switch } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { Select } from '@/ui/input/components/Select';
import { TextInput } from '@/ui/input/components/TextInput';

export const StyledPanel = styled.aside`
  background: ${themeCssVariables.background.primary};
  border-left: 1px solid ${themeCssVariables.border.color.medium};
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: ${themeCssVariables.spacing[3]};
  overflow-y: auto;
  padding: ${themeCssVariables.spacing[4]};
  width: 320px;

  h4 {
    color: ${themeCssVariables.font.color.light};
    font-size: ${themeCssVariables.font.size.xs};
    font-weight: ${themeCssVariables.font.weight.semiBold};
    margin: ${themeCssVariables.spacing[3]} 0 0;
  }
`;

export const StyledRow = styled.div`
  align-items: end;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};

  > * {
    flex: 1;
    min-width: 0;
  }

  > button {
    flex: none;
  }
`;

const StyledSwitch = styled.label`
  align-items: center;
  color: ${themeCssVariables.font.color.secondary};
  display: flex;
  justify-content: space-between;
`;

type PickProps<T extends string> = {
  label?: string;
  value: T | undefined;
  options: { value: T; label: string }[];
  /** What it says when nothing is picked, if nothing may be. */
  none?: string;
  onPick: (value: T | undefined) => void;
};

/** One of several, and nothing if that is allowed. */
export const Pick = <T extends string>({
  label,
  value,
  options,
  none,
  onPick,
}: PickProps<T>) => (
  <Select<string>
    dropdownId={`pick-${useId()}`}
    fullWidth
    label={label}
    value={value ?? ''}
    emptyOption={none === undefined ? undefined : { value: '', label: none }}
    pinnedOption={none === undefined ? undefined : { value: '', label: none }}
    options={options}
    withSearchInput={options.length > 8}
    onChange={(next) => onPick(next === '' ? undefined : (next as T))}
  />
);

export const Write = ({
  label,
  value,
  type,
  onWrite,
}: {
  label?: string;
  value: string | undefined;
  type?: 'number' | 'date' | 'url';
  onWrite: (value: string | undefined) => void;
}) => (
  <TextInput
    fullWidth
    label={label}
    aria-label={label}
    type={type}
    value={value ?? ''}
    onChange={(next) => onWrite(next === '' ? undefined : next)}
  />
);

export const Turn = ({
  children,
  on,
  onTurn,
}: {
  children: ReactNode;
  on: boolean | undefined;
  onTurn: (on: boolean | undefined) => void;
}) => (
  <StyledSwitch>
    {children}
    <Switch
      checked={on === true}
      onCheckedChange={(next: boolean) => onTurn(next || undefined)}
    />
  </StyledSwitch>
);
