import { type SearchField as GeneratedSearchField } from '~/types/old';

export type SearchFieldMetadataItem = Omit<
  GeneratedSearchField,
  '__typename'
> & {
  __typename?: string;
};
