import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { getLabelIdentifierFieldMetadataItem } from '@/object-metadata/utils/getLabelIdentifierFieldMetadataItem';
import { type ObjectRecord } from '@/object-record/types/ObjectRecord';
import { type ObjectRecordIdentifier } from '@/object-record/types/ObjectRecordIdentifier';
import { shapeOf } from '@/records/values';

import { getLabelIdentifierFieldValue } from './getLabelIdentifierFieldValue';
import { getLinkToShowPage } from './getLinkToShowPage';

export const getObjectRecordIdentifier = ({
  objectMetadataItem,
  record,
}: {
  objectMetadataItem: Pick<
    EnrichedObjectMetadataItem,
    'fields' | 'labelIdentifierFieldMetadataId' | 'nameSingular'
  >;
  record: ObjectRecord;
}): ObjectRecordIdentifier => ({
  id: record.id,
  name: `${getLabelIdentifierFieldValue(
    record,
    getLabelIdentifierFieldMetadataItem(objectMetadataItem),
  )}`,
  avatarShape: shapeOf(objectMetadataItem.nameSingular),
  linkToShowPage: getLinkToShowPage(objectMetadataItem.nameSingular, record),
});
