import { type ViewSortDirection } from '~/types/old';

export type RecordSort = {
  id: string;
  fieldMetadataId: string;
  direction: ViewSortDirection;
  subFieldName?: string | null;
};
