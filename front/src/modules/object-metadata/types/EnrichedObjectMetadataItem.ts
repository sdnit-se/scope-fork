import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type ObjectOpenRecordIn } from '~/types/old';

/** A kind of record, as the screens from before know it. */
export type EnrichedObjectMetadataItem = {
  /** Its name, as everywhere on the server. */
  id: string;
  nameSingular: string;
  namePlural: string;
  labelSingular: string;
  labelPlural: string;
  icon?: string | null;
  description?: string | null;
  color?: string | null;
  isActive: boolean;
  isSystem: boolean;
  isUICreatable: boolean;
  isUIEditable: boolean;
  labelIdentifierFieldMetadataId: string;
  openRecordIn: ObjectOpenRecordIn;
  fields: FieldMetadataItem[];
  readableFields: FieldMetadataItem[];
  updatableFields: FieldMetadataItem[];
};
