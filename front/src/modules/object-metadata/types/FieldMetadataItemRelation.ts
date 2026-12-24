import { type RelationType } from '~/types/old';

type OfField = { id: string; name: string };
type OfObject = { id: string; nameSingular: string; namePlural: string };

export type FieldMetadataItemRelation = {
  type: RelationType;
  sourceFieldMetadata: OfField;
  targetFieldMetadata: OfField;
  sourceObjectMetadata: OfObject;
  targetObjectMetadata: OfObject;
};
