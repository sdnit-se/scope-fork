import { useStore } from 'jotai';
import { useCallback } from 'react';
import { type Kind } from 'scope';
import { SidePanelPages } from 'twenty-shared/types';
import { IconPlus } from 'twenty-ui/icon';
import { v4 } from 'uuid';

import { see, seen } from '@/records/seen';
import { type Draft, same } from '@/records/useSave';
import { type Values } from '@/records/values';
import { useNavigateSidePanel } from '@/side-panel/hooks/useNavigateSidePanel';
import { SidePanelPageComponentInstanceContext } from '@/side-panel/states/contexts/SidePanelPageComponentInstanceContext';
import { createAtomComponentState } from '@/ui/utilities/state/jotai/utils/createAtomComponentState';
import { unsentIn } from '~/areas/unsent';
import { word } from '~/areas/word';

export type Form = Draft & {
  kind: string;
  /** What was filled in from the start, also in the next one. */
  values: Values;
  /** Whether the record opens beside the page when it is made, since it was begun on the page of another one. */
  staysHere: boolean;
  /** Whether it has what somebody wrote in one before and never made. */
  isLeft: boolean;
};

export const formState = createAtomComponentState<Form | undefined>({
  key: 'records/form',
  defaultValue: undefined,
  componentInstanceContext: SidePanelPageComponentInstanceContext,
});

/** What somebody has written in the form for a kind and not made yet, and the records that were made for it. */
type Left = Pick<Draft, 'made'> & { values: Values };

const about = (kind: string) => `new ${kind}`;

/** Keeps what was written in a form for the next one of its kind, also when the page is loaded again. What was filled in for them is not. */
export const useKeepForm = () => {
  const store = useStore();

  return useCallback(
    ({ id, kind, values, made }: Form) => {
      const { id: _, __typename, ...now } = seen(store, id) ?? { id };
      const typed = Object.fromEntries(
        Object.entries(now).filter(([name, value]) => !same(value, values[name])),
      );
      const left: Left = { values: typed, made };
      unsentIn(store).write(
        about(kind),
        Object.keys(typed).length > 0 ? JSON.stringify(left) : '',
      );
    },
    [store],
  );
};

/** Lets go of what was written in the form for a kind. */
export const useForgetForm = () => {
  const store = useStore();

  return useCallback(
    (kind: string) => unsentIn(store).write(about(kind), ''),
    [store],
  );
};

/** Starts a new record in the browser. Its cells read it where they read every other one. */
export const useNewDraft = () => {
  const store = useStore();

  return useCallback(
    (page: string, form: Omit<Form, 'id' | 'made' | 'isLeft'>, left?: Left) => {
      const id = v4();
      see(store, form.kind, [{ id, ...form.values, ...left?.values }]);
      store.set(formState.atomFamily({ instanceId: page }), {
        ...form,
        id,
        made: left?.made ?? [],
        isLeft: left !== undefined,
      });
    },
    [store],
  );
};

/**
 * Opens the form for a new record of a kind beside the page, with what somebody wrote in one before and never made. What is `given` by the
 * place where they begin, such as whose page it is, goes before that.
 */
export const useOpenForm = () => {
  const store = useStore();
  const newDraft = useNewDraft();
  const { navigateSidePanel } = useNavigateSidePanel();

  return useCallback(
    (kind: Kind, values: Values, staysHere: boolean, given: Values = values) => {
      const page = v4();
      const { values: written = {}, made = [] }: Partial<Left> = JSON.parse(
        unsentIn(store).read(about(kind.name)) || '{}',
      );
      const left = Object.fromEntries(
        Object.entries(written).filter(([name]) => !(name in given)),
      );
      newDraft(
        page,
        { kind: kind.name, values, staysHere },
        Object.keys(left).length > 0 ? { values: left, made } : undefined,
      );
      navigateSidePanel({
        page: SidePanelPages.RecordCreationForm,
        pageTitle: word(kind.single ?? kind.words),
        pageIcon: IconPlus,
        pageId: page,
      });
    },
    [store, newDraft, navigateSidePanel],
  );
};
