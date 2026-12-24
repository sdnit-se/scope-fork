import { type IndexFieldMetadataItem } from '@/object-metadata/types/IndexFieldMetadataItem';
import { type Index as GeneratedIndex } from '~/types/old';

export type IndexMetadataItem = Omit<
  GeneratedIndex,
  | '__typename'
  | 'indexFieldMetadatas'
  | 'objectMetadata'
  | 'indexFieldMetadataList'
> & {
  __typename?: string;
  indexFieldMetadatas: IndexFieldMetadataItem[];
};
