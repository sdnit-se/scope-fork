import { useStore } from 'jotai';
import { useCallback } from 'react';
import { type Kind } from 'scope';
import { SidePanelPages } from 'twenty-shared/types';
import { IconPlus } from 'twenty-ui/icon';
import { v4 } from 'uuid';

import { see } from '@/records/seen';
import { type Draft } from '@/records/useSave';
import { type Values } from '@/records/values';
import { useNavigateSidePanel } from '@/side-panel/hooks/useNavigateSidePanel';
import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';
import { createAtomComponentState } from '@/ui/utilities/state/jotai/utils/createAtomComponentState';
import { word } from '~/areas/word';

export type Form = Draft & {
  kind: string;
  /** What was filled in from the start, also in the next one. */
  values: Values;
  /** Whether the record opens beside the page when it is made, since it was begun on the page of another one. */
  staysHere: boolean;
};

export const formState = createAtomComponentState<Form | undefined>({
  key: 'records/form',
  defaultValue: undefined,
  componentInstanceContext: SidePanelPageComponentInstanceContext,
});

/** Starts a new record in the browser. Its cells read it where they read every other one. */
export const useNewDraft = () => {
  const store = useStore();

  return useCallback(
    (page: string, form: Omit<Form, 'id' | 'made'>) => {
      const id = v4();
      see(store, form.kind, [{ id, ...form.values }]);
      store.set(formState.atomFamily({ instanceId: page }), {
        ...form,
        id,
        made: [],
      });
    },
    [store],
  );
};

/** Opens the form for a new record of a kind beside the page. */
export const useOpenForm = () => {
  const newDraft = useNewDraft();
  const { navigateSidePanel } = useNavigateSidePanel();

  return useCallback(
    (kind: Kind, values: Values, staysHere: boolean) => {
      const page = v4();
      newDraft(page, { kind: kind.name, values, staysHere });
      navigateSidePanel({
        page: SidePanelPages.RecordCreationForm,
        pageTitle: word(kind.single ?? kind.words),
        pageIcon: IconPlus,
        pageId: page,
      });
    },
    [newDraft, navigateSidePanel],
  );
};
