import { type IndexField as GeneratedIndexField } from '~/types/old';

export type IndexFieldMetadataItem = Omit<GeneratedIndexField, '__typename'> & {
  __typename?: string;
};
