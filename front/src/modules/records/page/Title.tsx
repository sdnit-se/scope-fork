import { type Kind } from 'scope';

import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { RecordTitleCell } from '@/object-record/record-title-cell/components/RecordTitleCell';
import { type RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { fieldOf } from '@/records/kinds';
import { mayEdit, type Row } from '@/records/values';
import { word } from '~/areas/word';
import { FieldMetadataType } from '~/generated-metadata/graphql';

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
        recordId: row.id,
        isLabelIdentifier: false,
        isRecordFieldReadOnly: !mayEdit(kind, label, row),
        fieldDefinition: {
          fieldMetadataId: `${kind.name}.${kind.label}`,
          label: word(label?.words ?? ''),
          iconName: '',
          type: FieldMetadataType.TEXT,
          metadata: {
            fieldName: kind.label,
            objectMetadataNameSingular: kind.name,
          },
        },
      }}
    >
      <RecordTitleCell key={row.id} sizeVariant={size} containerType={place} />
    </FieldContext.Provider>
  );
};
