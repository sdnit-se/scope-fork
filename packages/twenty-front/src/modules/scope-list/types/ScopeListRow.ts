import { type ScopeListCell } from '@/scope-list/types/ScopeListCell';

export type ScopeListMatch = { label: string; snippet: string };

export type ScopeListRow = {
  id: string;
  updatedAt: string;
  cellByFieldName: Partial<Record<string, ScopeListCell>>;
  searchText: string;
  match?: ScopeListMatch;
};
