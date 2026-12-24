import { type RecordChipData } from '@/object-record/record-field/ui/types/RecordChipData';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { useKind } from '@/records/kinds';
import { nameOf, shapeOf } from '@/records/values';

/** What a record is called, and the outline of its picture. A link carries only a name, whatever field its kind is called by. */
export const useRecordChipData = ({
  objectNameSingular,
  record,
}: {
  objectNameSingular: string;
  record: ObjectRecord;
}): { recordChipData: RecordChipData } => {
  const kind = useKind(objectNameSingular);

  return {
    recordChipData: {
      recordId: record.id,
      name:
        nameOf(kind, record) ||
        (typeof record.name === 'string' ? record.name : ''),
      avatarShape: shapeOf(objectNameSingular),
      avatarUrl: record.avatarUrl ?? '',
      isLabelIdentifier: false,
      objectNameSingular,
    },
  };
};
