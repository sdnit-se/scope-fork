import { useContext } from 'react';

import { RecordChip } from '@/object-record/components/RecordChip';
import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { useFieldFocus } from '@/object-record/record-field/ui/hooks/useFieldFocus';
import { useFieldHere } from '@/records/useFieldHere';
import { Shown } from '@/records/Shown';
import { ForbiddenFieldDisplay } from '@/object-record/record-field/ui/meta-types/display/components/ForbiddenFieldDisplay';

/** What the record of a cell has in its field. */
export const FieldDisplay = () => {
  const {
    isForbidden,
    isLabelIdentifier,
    disableChipClick,
    displayedMaxRows,
    maxWidth,
    onRecordChipClick,
    triggerEvent,
  } = useContext(FieldContext);
  const { kind, field, row } = useFieldHere();
  const { isFocused } = useFieldFocus();

  if (isForbidden) return <ForbiddenFieldDisplay />;
  if (kind === undefined || field === undefined || !row) return null;

  return isLabelIdentifier ? (
    <RecordChip
      maxWidth={maxWidth}
      objectNameSingular={kind.name}
      record={{ __typename: kind.name, ...row }}
      size="sm"
      forceDisableClick={disableChipClick}
      triggerEvent={triggerEvent}
      onClick={onRecordChipClick}
    />
  ) : (
    <Shown
      field={field}
      row={row}
      lines={displayedMaxRows}
      focused={isFocused}
      still={disableChipClick}
      trigger={triggerEvent}
    />
  );
};
