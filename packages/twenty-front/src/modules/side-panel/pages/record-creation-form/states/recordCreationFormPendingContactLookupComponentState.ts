import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';
import { createAtomComponentState } from '@/ui/utilities/state/jotai/utils/createAtomComponentState';

export const recordCreationFormPendingContactLookupComponentState =
  createAtomComponentState<string | null>({
    key: 'side-panel/record-creation-form-pending-contact-lookup',
    defaultValue: null,
    componentInstanceContext: SidePanelPageComponentInstanceContext,
  });
