import { type ViewFilterGroupLogicalOperator } from '~/types/old';

export type ViewFilterGroup = {
  id: string;
  viewId: string;
  parentViewFilterGroupId?: string | null;
  logicalOperator: ViewFilterGroupLogicalOperator;
  positionInViewFilterGroup?: number | null;
};
