import { type FieldMetadataItemRelation } from '@/object-metadata/types/FieldMetadataItemRelation';
import {
  type FieldDateMetadataSettings,
  type FieldRelationMetadataSettings,
} from '@/object-record/record-field/ui/types/FieldMetadata';

import {
  type FieldMetadataMultiItemSettings,
  type PartialFieldMetadataItemOption,
} from 'twenty-shared/types';
import { type ThemeColor } from 'twenty-ui/theme';
import { type FieldMetadataType } from '~/types/old';

export type FieldMetadataItemOption = PartialFieldMetadataItemOption & {
  color: ThemeColor;
};

/** A field of a kind, as the screens from before know it. */
export type FieldMetadataItem = {
  /** Its kind and its name, such as `deal.amount`. */
  id: string;
  name: string;
  label: string;
  type: FieldMetadataType;
  icon?: string | null;
  description?: string | null;
  isActive?: boolean | null;
  isNullable?: boolean | null;
  isSystem?: boolean | null;
  isUIEditable?: boolean | null;
  isUnique?: boolean | null;
  objectMetadataId?: string;
  // oxlint-disable-next-line typescript/no-explicit-any
  defaultValue?: any;
  options?: FieldMetadataItemOption[] | null;
  relation?: FieldMetadataItemRelation | null;
  morphRelations?: FieldMetadataItemRelation[] | null;
  settings?:
    | FieldDateMetadataSettings
    | FieldMetadataMultiItemSettings
    | FieldRelationMetadataSettings
    | null;
};
