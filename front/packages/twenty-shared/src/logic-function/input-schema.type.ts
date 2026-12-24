import { type FieldMetadataType } from '@/types';

export type InputSchemaPropertyType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'array'
  | 'object'
  | 'unknown'
  | 'record'
  | 'records'
  | FieldMetadataType;

export type InputSchemaProperty = {
  type: InputSchemaPropertyType;
  enum?: string[];
  items?: InputSchemaProperty;
  properties?: Record<string, InputSchemaProperty>;
  multiline?: boolean;
  label?: string;
  objectUniversalIdentifier?: string;
};

export type InputSchema = InputSchemaProperty[];
