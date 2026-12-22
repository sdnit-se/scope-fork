import { createAtomComponentState } from '@/ui/utilities/state/jotai/utils/createAtomComponentState';
import { ViewComponentInstanceContext } from '@/views/states/contexts/ViewComponentInstanceContext';

export const scopeListRecordIdsComponentState = createAtomComponentState<
  string[] | undefined
>({
  key: 'scopeListRecordIdsComponentState',
  defaultValue: undefined,
  componentInstanceContext: ViewComponentInstanceContext,
});
