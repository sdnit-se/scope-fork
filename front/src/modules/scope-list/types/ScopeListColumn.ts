import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';

export type ScopeListColumn = {
  fieldMetadataItem: FieldMetadataItem;
  width: number;
  hasSum: boolean;
};
