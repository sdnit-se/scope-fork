import { type useStore } from 'jotai';
import { type Id } from 'scope';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { type Made } from '@/records/useSave';
import { type Values } from '@/records/values';

/** An edit that has not been answered yet: what is written, over what, and the call that writes it. */
export type Unsaved = {
  call: Id;
  at: number;
  kind: string;
  id: Id;
  values: Values;
  saw: Values;
  made: Made[];
};

type Store = ReturnType<typeof useStore>;

/** Each person's own, since several may use the same browser. */
const placeOf = (store: Store) => {
  const me = store.get(currentWorkspaceMemberState.atom)?.id;

  return me && `scope-edit:${me}:`;
};

/**
 * Has the browser keep an edit until the server has answered it, so that it is not lost when the page is loaded again, the session
 * ends or the machine stops. Gives back what lets go of it. A secret is never written down here.
 */
export const keepEdit = (store: Store, edit: Omit<Unsaved, 'at'>) => {
  const place = placeOf(store);
  const kind = kindOf(store.get(kindsState), edit.kind);
  if (
    place === undefined ||
    Object.keys(edit.values).some(
      (name) => fieldOf(kind, name)?.type === 'secret',
    )
  )
    return () => {};
  const key = place + edit.call;
  try {
    localStorage.setItem(key, JSON.stringify({ ...edit, at: Date.now() }));
  } catch {
    // The browser keeps nothing here, or has no room. The edit is still in this page.
  }

  return () => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Then there is nothing to let go of.
    }
  };
};

/** The edits that earlier pages of this person had no answer to, in the order they were made. */
export const keptEdits = (store: Store): Unsaved[] => {
  const place = placeOf(store);
  if (place === undefined) return [];
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(place))
      .map((key) => JSON.parse(localStorage.getItem(key) ?? '') as Unsaved)
      .sort((a, b) => a.at - b.at);
  } catch {
    return [];
  }
};
