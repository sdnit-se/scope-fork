import { type FieldMetadataItemRelation } from '@/object-metadata/types/FieldMetadataItemRelation';
import { type AllowedAddressSubField, type FieldMetadataMultiItemSettings } from 'twenty-shared/types';
import { type ThemeColor } from 'twenty-ui/theme';
import { type RelationType } from '~/types/old';

type BaseFieldMetadata = {
  description?: string | null;
  fieldName: string;
  objectMetadataNameSingular?: string;
  applicationId?: string | null;
  isUIEditable?: boolean;
};

export type FieldUuidMetadata = BaseFieldMetadata & {
  settings?: null;
};

export type FieldBooleanMetadata = BaseFieldMetadata & {
  settings?: null;
};

export type FieldTextMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: {
    displayedMaxRows?: number;
  };
};

export enum FieldDateDisplayFormat {
  RELATIVE = 'RELATIVE',
  USER_SETTINGS = 'USER_SETTINGS',
  CUSTOM = 'CUSTOM',
}

export type FieldDateMetadataSettings =
  | {
      displayFormat?: FieldDateDisplayFormat.CUSTOM;
      customUnicodeDateFormat: string;
    }
  | {
      displayFormat?: Exclude<
        FieldDateDisplayFormat,
        FieldDateDisplayFormat.CUSTOM
      >;
    };

export type FieldDateTimeMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: FieldDateMetadataSettings;
};

export type FieldDateMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: FieldDateMetadataSettings;
};

export const FIELD_NUMBER_VARIANT = [
  'number',
  'percentage',
  'shortNumber',
] as const;
export type FieldNumberVariant = (typeof FIELD_NUMBER_VARIANT)[number];

export type FieldNumberMetadata = BaseFieldMetadata & {
  placeHolder: string;
  isPositive?: boolean;
  settings?: {
    decimals?: number;
    type?: FieldNumberVariant;
  };
};

export type FieldLinkMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: null;
};

export type FieldLinksMetadata = BaseFieldMetadata & {
  settings?: FieldMetadataMultiItemSettings | null;
};

export type FieldCurrencyMetadata = BaseFieldMetadata & {
  placeHolder: string;
  isPositive?: boolean;
  settings?: {
    format: FieldCurrencyFormat | null;
    decimals?: number;
  };
};

export type FieldFullNameMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: null;
};

export type FieldEmailMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: null;
};

export type FieldEmailsMetadata = BaseFieldMetadata & {
  settings?: FieldMetadataMultiItemSettings | null;
};

export type FieldPhoneMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: null;
};

export type FieldRatingMetadata = BaseFieldMetadata & {
  settings?: null;
};

export type FieldAddressMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: {
    subFields?: AllowedAddressSubField[] | null;
  };
};

export type FieldRawJsonMetadata = BaseFieldMetadata & {
  placeHolder: string;
  settings?: null;
};

export type FieldRichTextMetadata = BaseFieldMetadata & {
  settings?: null;
};

export type FieldRelationMetadataSettings = {
  relationType?: RelationType;
  // Join column name for the foreign key (e.g., "petId" for a "pet" relation)
  joinColumnName?: string | null;
  // Points to the target field on the junction object
  // For MORPH_RELATION fields, morphRelations already contains all targets
  junctionTargetFieldId?: string;
} | null;

// for later: refactor this in order to directly use relation without mapping
export type FieldRelationMetadata = BaseFieldMetadata & {
  relationFieldMetadataId: string;
  relationObjectMetadataNamePlural: string;
  relationObjectMetadataNameSingular: string;
  relationObjectMetadataId: string;
  relationType?: RelationType;
  targetFieldMetadataName?: string;
  useEditButton?: boolean;
  settings?: FieldRelationMetadataSettings;
};

export type FieldMorphRelationMetadata = BaseFieldMetadata & {
  morphRelations: FieldMetadataItemRelation[];
  relationType: RelationType;
  useEditButton?: boolean;
  settings?: FieldRelationMetadataSettings;
};

export type FieldSelectMetadata = BaseFieldMetadata & {
  options: { label: string; color: ThemeColor; value: string }[];
  isNullable: boolean;
  settings?: null;
};

export type FieldMultiSelectMetadata = BaseFieldMetadata & {
  options: { label: string; color: ThemeColor; value: string }[];
  settings?: null;
};

export type FieldActorMetadata = BaseFieldMetadata & {
  settings?: null;
};

export type FieldArrayMetadata = BaseFieldMetadata & {
  values: { label: string; value: string }[];
  settings?: FieldMetadataMultiItemSettings | null;
};

export type FieldPhonesMetadata = BaseFieldMetadata & {
  settings?: FieldMetadataMultiItemSettings | null;
};

export type FieldTsVectorMetadata = BaseFieldMetadata & {
  settings?: null;
};

export type FieldFilesMetadata = BaseFieldMetadata & {
  settings?: FieldMetadataMultiItemSettings | null;
};

export type FieldMetadata =
  | FieldBooleanMetadata
  | FieldCurrencyMetadata
  | FieldDateTimeMetadata
  | FieldDateMetadata
  | FieldEmailMetadata
  | FieldEmailsMetadata
  | FieldFilesMetadata
  | FieldFullNameMetadata
  | FieldLinkMetadata
  | FieldLinksMetadata
  | FieldNumberMetadata
  | FieldPhoneMetadata
  | FieldPhonesMetadata
  | FieldRatingMetadata
  | FieldRelationMetadata
  | FieldMorphRelationMetadata
  | FieldSelectMetadata
  | FieldMultiSelectMetadata
  | FieldTextMetadata
  | FieldUuidMetadata
  | FieldAddressMetadata
  | FieldActorMetadata
  | FieldArrayMetadata
  | FieldTsVectorMetadata
  | FieldRawJsonMetadata
  | FieldRichTextMetadata;

export const fieldMetadataCurrencyFormat = ['short', 'full'] as const;
export type FieldCurrencyFormat = (typeof fieldMetadataCurrencyFormat)[number];
export type FieldMultiSelectValue = string[] | null;

