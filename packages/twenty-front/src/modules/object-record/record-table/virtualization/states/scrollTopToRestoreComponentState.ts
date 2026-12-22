import { RecordTableComponentInstanceContext } from '@/object-record/record-table/states/context/RecordTableComponentInstanceContext';
import { createAtomComponentState } from '@/ui/utilities/state/jotai/utils/createAtomComponentState';

export const scrollTopToRestoreComponentState = createAtomComponentState<
  Record<string, number>
>({
  key: 'scrollTopToRestoreComponentState',
  componentInstanceContext: RecordTableComponentInstanceContext,
  defaultValue: {},
});
