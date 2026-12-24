import { CoreObjectNameSingular } from 'twenty-shared/types';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { getBasePathToShowPage } from '@/object-metadata/utils/getBasePathToShowPage';
import { shapeOf } from '@/records/values';
import { type ObjectRecordIdentifier } from '@/object-record/types/ObjectRecordIdentifier';
import { isDefined } from 'twenty-shared/utils';

type RecordIdentifierDTO = {
  id: string;
  labelIdentifier: string;
};

export const recordIdentifierToObjectRecordIdentifier = ({
  recordIdentifier,
  objectMetadataItem,
}: {
  recordIdentifier: RecordIdentifierDTO;
  objectMetadataItem: EnrichedObjectMetadataItem;
}): ObjectRecordIdentifier => {
  const basePathToShowPage = getBasePathToShowPage({
    objectNameSingular: objectMetadataItem.nameSingular,
  });

  const isWorkspaceMemberObjectMetadata =
    objectMetadataItem.nameSingular === CoreObjectNameSingular.WorkspaceMember;

  let linkToShowPage = '';

  if (
    objectMetadataItem.nameSingular === CoreObjectNameSingular.NoteTarget ||
    objectMetadataItem.nameSingular === CoreObjectNameSingular.TaskTarget
  ) {
    linkToShowPage = '';
  } else if (
    !isWorkspaceMemberObjectMetadata &&
    isDefined(recordIdentifier.id)
  ) {
    linkToShowPage = `${basePathToShowPage}${recordIdentifier.id}`;
  }

  return {
    id: recordIdentifier.id,
    name: recordIdentifier.labelIdentifier,
    avatarShape: shapeOf(objectMetadataItem.nameSingular),
    linkToShowPage,
  };
};
