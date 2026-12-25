import { t } from '@lingui/core/macro';
import { type Refusal, Refused } from 'scope';

import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { LEAVING } from '~/areas/signin/leaving';
import { profileState } from '~/areas/signin/standing';
import said from '~/areas/signin/sv.json';
import { sealedIn } from '~/areas/unsent';

const LOST: Refusal = {
  code: 'busy',
  sentence: 'Scope cannot be reached. Try again.',
};

/** Sends something to a door where one need not be signed in. */
export const knock = async <T>(door: string, body: object = {}): Promise<T> => {
  const response = await fetch(door, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => undefined);
  if (response?.ok) return response.json();
  throw new Refused(
    response ? await response.json().catch(() => LOST) : LOST,
  );
};

const here = () => new URLSearchParams(window.location.search);

/** Pages that are only for whoever is not in yet. Letters from before lead to `/invite/`. */
export const BEFORE = /^\/(welcome|invite|verify)(\/|$)/;

/** Goes to Google to choose an account, and comes back to the page that somebody asked for. */
export const goToGoogle = () => {
  const { pathname, search } = window.location;
  const back = BEFORE.test(pathname) ? '/' : pathname + search;
  window.location.assign(`/auth/google?back=${encodeURIComponent(back)}`);
};

/** What the server said when it sent the browser here. Anybody can write such an address, so nothing is shown that the server does not say. */
export const told = () => {
  const sorry = here().get('sorry');

  return {
    step: here().get('step'),
    sorry:
      sorry === null || Object.hasOwn(said, sorry)
        ? sorry
        : 'That did not work. Sign in again.',
  };
};


const store = {
  get: () => {
    try {
      return window.localStorage.getItem(LEAVING);
    } catch {
      return null;
    }
  },
  set: (pass: string | null) => {
    try {
      if (pass === null) window.localStorage.removeItem(LEAVING);
      else window.localStorage.setItem(LEAVING, pass);
    } catch {
      // Without a memory it is only not tried again.
    }
  },
};

/**
 * Ends the session of this browser. When nobody answers it is tried again the next time the page opens, and it ends that very session, not
 * one that was begun since.
 */
export const signOut = async () => {
  // Once the session has ended it cannot be saved, so this comes before the browser would ask.
  const sealed = sealedIn(jotaiStore);
  if (
    sealed.is() &&
    !window.confirm(
      t`Something you have written is not saved and will be lost. Sign out all the same?`,
    )
  )
    return;
  sealed.forget();
  const pass = jotaiStore.get(profileState.atom)?.pass ?? null;
  if (pass !== null) store.set(pass);
  await knock('/auth/out', pass === null ? {} : { pass }).then(
    () => store.set(null),
    () => {},
  );
  window.location.assign('/welcome');
};

export const finishSigningOut = async () => {
  const pass = store.get();
  if (pass === null) return;
  await knock('/auth/out', { pass }).then(
    () => store.set(null),
    () => {},
  );
};
