import { createAtomComponentState } from '@/ui/utilities/state/jotai/utils/createAtomComponentState';
import { ViewComponentInstanceContext } from '@/views/states/contexts/ViewComponentInstanceContext';

export const scopeListRowCountComponentState = createAtomComponentState<
  number | 'loading' | 'table'
>({
  key: 'scopeListRowCountComponentState',
  defaultValue: 'loading',
  componentInstanceContext: ViewComponentInstanceContext,
});
