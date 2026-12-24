import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { isHiddenSystemField } from '@/object-metadata/utils/isHiddenSystemField';
import { FieldMetadataType } from '~/generated-metadata/graphql';

const SUPPORTED_FIELD_TYPES = new Set<FieldMetadataType>([
  FieldMetadataType.TEXT,
  FieldMetadataType.NUMBER,
  FieldMetadataType.DATE,
  FieldMetadataType.BOOLEAN,
  FieldMetadataType.SELECT,
  FieldMetadataType.MULTI_SELECT,
  FieldMetadataType.EMAILS,
  FieldMetadataType.LINKS,
  FieldMetadataType.FULL_NAME,
  FieldMetadataType.ADDRESS,
  FieldMetadataType.PHONES,
  FieldMetadataType.CURRENCY,
  FieldMetadataType.DATE_TIME,
  FieldMetadataType.RAW_JSON,
  FieldMetadataType.UUID,
  FieldMetadataType.ARRAY,
  FieldMetadataType.RELATION,
  FieldMetadataType.MORPH_RELATION,
  FieldMetadataType.RICH_TEXT,
]);

export const shouldDisplayFormMultiEditField = (
  fieldMetadataItem: FieldMetadataItem,
) => {
  const isRelation =
    fieldMetadataItem.type === FieldMetadataType.RELATION ||
    fieldMetadataItem.type === FieldMetadataType.MORPH_RELATION;

  return (
    SUPPORTED_FIELD_TYPES.has(fieldMetadataItem.type) &&
    (!isRelation ||
      fieldMetadataItem.settings?.['relationType'] === 'MANY_TO_ONE') &&
    (fieldMetadataItem.isUIEditable ?? true) &&
    !isHiddenSystemField(fieldMetadataItem) &&
    fieldMetadataItem.isActive &&
    fieldMetadataItem.isUnique !== true
  );
};
