import { type ViewSortDirection } from '~/types/old';

export type ViewSort = {
  id: string;
  fieldMetadataId: string;
  createdAt?: string;
  updatedAt?: string;
  direction: ViewSortDirection;
  subFieldName?: string | null;
  viewId?: string;
};
