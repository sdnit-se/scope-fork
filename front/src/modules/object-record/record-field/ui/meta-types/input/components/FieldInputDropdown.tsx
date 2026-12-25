import { type KeyboardEvent, type ReactNode, useContext } from 'react';
import { Key } from 'ts-key-enum';
import { isDefined } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';

import { useFieldInputAnchorContextOrThrow } from '@/object-record/record-field/ui/contexts/FieldInputAnchorContext';
import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { type Values } from '@/records/values';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { useLeaveInput } from '@/ui/input/hooks/useLeaveInput';
import { isForButton } from '@/ui/layout/dropdown/utils/isForButton';
import { preventDropdownDismissOnInputElement } from '@/ui/layout/dropdown/utils/preventDropdownDismissOnInputElement';

type FieldInputDropdownProps = {
  children: ReactNode;
  /** What a screen reader calls it. */
  label: string;
  /** What to save when somebody goes on to the next cell. `marked` is the `data-is` of the option that Enter would pick by the words there. */
  value: (marked: string | undefined) => Values;
  /** What is looked for in it. */
  words?: string;
  onDismiss: () => void;
  multiple?: boolean;
};

const OPTION = '[data-dropdown-option-item]';

export const FieldInputDropdown = ({
  children,
  label,
  value,
  words = '',
  onDismiss,
  multiple,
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
    const { currentTarget, target } = event;
    const marked =
      words.trim() === ''
        ? null
        : ((target as Element).closest<HTMLElement>(OPTION) ??
          currentTarget.querySelector<HTMLElement>(OPTION));
    handleTab({ newValue: value(marked?.dataset.is) });
  };

  return (
    <Dropdown.Root
      type="picker"
      multiple={multiple}
      open
      onOpenChange={handleOpenChange}
      onInteractOutside={preventDropdownDismissOnInputElement}
      isPressPassedOn={(target) => isForButton(target, words)}
    >
      <DropdownContent
        anchor={anchorRef}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
        collisionPadding={collisionPadding}
        aria-label={label}
        finalFocus={false}
        onKeyDown={handleKeyDown}
      >
        {children}
      </DropdownContent>
    </Dropdown.Root>
  );
};
