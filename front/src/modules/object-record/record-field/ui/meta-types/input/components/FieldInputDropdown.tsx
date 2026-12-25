import { type KeyboardEvent, type ReactNode, useContext } from 'react';
import { Key } from 'ts-key-enum';
import { isDefined } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';

import { useFieldInputAnchorContextOrThrow } from '@/object-record/record-field/ui/contexts/FieldInputAnchorContext';
import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { type Values } from '@/records/values';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { useLeaveInput } from '@/ui/input/hooks/useLeaveInput';
import { preventDropdownDismissOnInputElement } from '@/ui/layout/dropdown/utils/preventDropdownDismissOnInputElement';

type FieldInputDropdownProps = {
  children: ReactNode;
  /** What a screen reader calls it. */
  label: string;
  /** What to save when somebody goes on to the next cell. */
  value?: Values;
  onDismiss: () => void;
  onEscape?: () => void;
  multiple?: boolean;
  width?: number;
  shouldSkipPersist?: boolean;
  shouldDismissOnOutsideInput?: boolean;
};

export const FieldInputDropdown = ({
  children,
  label,
  value,
  onDismiss,
  onEscape,
  multiple,
  width,
  shouldSkipPersist = false,
  shouldDismissOnOutsideInput = false,
}: FieldInputDropdownProps) => {
  const { onTab, onShiftTab } = useContext(FieldInputEventContext);
  const { anchorRef, align, sideOffset, alignOffset, collisionPadding } =
    useFieldInputAnchorContextOrThrow();

  // Of several, those that are ticked are saved when it closes. One is saved as it is picked.
  useLeaveInput(multiple ? onDismiss : undefined);

  const handleOpenChange = (open: boolean) => {
    if (!open) {
      onDismiss();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== Key.Tab) {
      return;
    }

    const handleTab = event.shiftKey ? onShiftTab : onTab;

    if (!isDefined(handleTab)) {
      onDismiss();
      return;
    }

    event.preventDefault();
    handleTab(shouldSkipPersist ? { skipPersist: true } : { newValue: value });
  };

  return (
    <Dropdown.Root
      type="picker"
      multiple={multiple}
      open
      onOpenChange={handleOpenChange}
      onEscapeKeyDown={
        isDefined(onEscape)
          ? (event) => {
              event.preventDefault();
              onEscape();
            }
          : undefined
      }
      onInteractOutside={
        shouldDismissOnOutsideInput
          ? undefined
          : preventDropdownDismissOnInputElement
      }
    >
      <DropdownContent
        anchor={anchorRef}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
        collisionPadding={collisionPadding}
        width={width}
        aria-label={label}
        finalFocus={false}
        onKeyDown={handleKeyDown}
      >
        {children}
      </DropdownContent>
    </Dropdown.Root>
  );
};
