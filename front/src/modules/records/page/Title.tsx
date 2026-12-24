import { type Kind } from 'scope';

import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { RecordTitleCell } from '@/object-record/record-title-cell/components/RecordTitleCell';
import { type RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { fieldOf } from '@/records/kinds';
import { mayEdit, type Row } from '@/records/values';
import { word } from '~/areas/word';

type TitleProps = {
  kind: Kind;
  row: Row;
  size: 'xs' | 'sm' | 'md';
  place: RecordTitleCellContainerType;
};

/** What a record is called, which a click changes. */
export const Title = ({ kind, row, size, place }: TitleProps) => {
  const label = fieldOf(kind, kind.label);

  return (
    <FieldContext.Provider
      value={{
        kind: kind.name,
        recordId: row.id,
        field: kind.label,
        words: word(label?.words ?? ''),
        isRecordFieldReadOnly: !mayEdit(kind, label, row),
      }}
    >
      <RecordTitleCell key={row.id} sizeVariant={size} containerType={place} />
    </FieldContext.Provider>
  );
};
