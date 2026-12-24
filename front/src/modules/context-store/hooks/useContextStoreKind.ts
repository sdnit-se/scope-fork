import { contextStoreCurrentObjectMetadataItemIdComponentState } from '@/context-store/states/contextStoreCurrentObjectMetadataItemIdComponentState';
import { useKind } from '@/records/kinds';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';

/** The kind whose list or record is on the screen. */
export const useContextStoreKind = () =>
  useKind(
    useAtomComponentStateValue(
      contextStoreCurrentObjectMetadataItemIdComponentState,
    ),
  );
