import { type RecordChipData } from '@/object-record/record-field/ui/types/RecordChipData';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { usePicture } from '@/file/pictures';
import { useKind } from '@/records/kinds';
import { hasPicture, nameOf, shapeOf } from '@/records/values';

/** What a record is called, and the outline of its picture. A link carries only a name, whatever field its kind is called by. */
export const useRecordChipData = ({
  objectNameSingular,
  record,
}: {
  objectNameSingular: string;
  record: ObjectRecord;
}): { recordChipData: RecordChipData } => {
  const kind = useKind(objectNameSingular);
  const picture = usePicture(hasPicture(kind) ? record.id : undefined);

  return {
    recordChipData: {
      recordId: record.id,
      name:
        nameOf(kind, record) ||
        (typeof record.name === 'string' ? record.name : ''),
      avatarShape: shapeOf(objectNameSingular),
      avatarUrl: picture ?? '',
      isLabelIdentifier: false,
      objectNameSingular,
    },
  };
};
