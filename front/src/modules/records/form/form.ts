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

/**
 * The record that a form was first sent as, for whoever never heard whether it was made, and what it said then. Its id is not the one that the
 * form has in the browser, or a list that shows the record would write over what is typed.
 */
type Sent = { id: string; values: Values };

/** What somebody has written in the form for a kind and not made yet, and the records that were made for it. */
type Left = Pick<Draft, 'made'> & { values: Values; sent?: Sent };

export type Form = Draft & {
  kind: string;
  /** What was filled in from the start, also in the next one. */
  values: Values;
  /** Whether the record opens beside the page when it is made, since it was begun on the page of another one. */
  staysHere: boolean;
  sent?: Sent;
  /** What they wrote in one before and never made, for as long as they have not taken it. */
  left?: Left;
};

export const formState = createAtomComponentState<Form | undefined>({
  key: 'records/form',
  defaultValue: undefined,
  componentInstanceContext: SidePanelPageComponentInstanceContext,
});

type Store = ReturnType<typeof useStore>;

const about = (kind: string) => `new ${kind}`;

/** What somebody has written in a form themselves. */
const typedIn = (store: Store, { id, values }: Form): Values => {
  const { id: _, __typename, ...now } = seen(store, id) ?? { id };

  return Object.fromEntries(
    Object.entries(now).filter(([name, value]) => !same(value, values[name])),
  );
};

/** Keeps what is written in a form for the next one of its kind, also when the page is loaded again. */
export const useKeepForm = () => {
  const store = useStore();

  return useCallback(
    (form: Form) => {
      const values = typedIn(store, form);
      const left: Left | undefined =
        Object.keys(values).length > 0
          ? { values, made: form.made, sent: form.sent }
          : form.left;
      unsentIn(store).write(about(form.kind), left ? JSON.stringify(left) : '');
    },
    [store],
  );
};

/**
 * Fills in what somebody wrote in a form before, but not over what they have written since. It is the same record as then, or it would be
 * made twice when it had been and only the answer was lost.
 */
export const useTakeLeft = () => {
  const store = useStore();

  return useCallback(
    (page: string, { left, ...form }: Form) => {
      const id = v4();
      see(store, form.kind, [
        {
          ...seen(store, form.id),
          ...left?.values,
          ...typedIn(store, form),
          id,
        },
      ]);
      store.set(formState.atomFamily({ instanceId: page }), {
        ...form,
        id,
        made: [...form.made, ...(left?.made ?? [])],
        sent: left?.sent,
      });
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
    (page: string, form: Omit<Form, 'id' | 'made' | 'sent'>) => {
      const id = v4();
      see(store, form.kind, [{ id, ...form.values }]);
      store.set(formState.atomFamily({ instanceId: page }), {
        ...form,
        id,
        made: [],
        sent: undefined,
      });
    },
    [store],
  );
};

/**
 * Opens the form for a new record of a kind beside the page, and offers what somebody wrote in one before and never made. What is `given` by
 * the place where they begin, such as whose page it is, is not taken from that.
 */
export const useOpenForm = () => {
  const store = useStore();
  const newDraft = useNewDraft();
  const { navigateSidePanel } = useNavigateSidePanel();

  return useCallback(
    (kind: Kind, values: Values, staysHere: boolean, given: Values = values) => {
      const page = v4();
      const before = unsentIn(store).read(about(kind.name));
      const left: Left | undefined = before ? JSON.parse(before) : undefined;
      const written = Object.entries(left?.values ?? {}).filter(
        ([name]) => !(name in given),
      );
      newDraft(page, {
        kind: kind.name,
        values,
        staysHere,
        ...(left &&
          written.length > 0 && {
            left: { ...left, values: Object.fromEntries(written) },
          }),
      });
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
