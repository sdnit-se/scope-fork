import { useContext, useRef } from 'react';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { AboutPicker } from '@/records/AboutPicker';
import { type Row } from '@/records/values';
import { LegacyDropdownContent } from '@/ui/layout/dropdown/components/LegacyDropdownContent';
import { isForButton } from '@/ui/layout/dropdown/utils/isForButton';
import { useListenClickOutside } from '@/ui/utilities/pointer-event/hooks/useListenClickOutside';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';

/** What a note or a task is about, as a field that is changed in place. */
export const AboutInput = ({
  row,
  typed,
}: {
  row: Row | null | undefined;
  typed?: string;
}) => {
  const { onCancel } = useContext(FieldInputEventContext);
  const id = useAvailableComponentInstanceIdOrThrow(
    RecordFieldComponentInstanceContext,
  );
  const box = useRef<HTMLDivElement>(null);

  useListenClickOutside({
    refs: [box],
    callback: (event) => {
      if (!isForButton(event.target, box.current?.querySelector('input')?.value)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      onCancel?.();
    },
    listenerId: `${id}-about`,
  });

  if (!row) return null;

  return (
    <LegacyDropdownContent ref={box}>
      <AboutPicker
        item={row.id}
        focusId={id}
        typed={typed}
        onLeave={() => onCancel?.()}
      />
    </LegacyDropdownContent>
  );
};
