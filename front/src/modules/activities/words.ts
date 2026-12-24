import { useCallback, useSyncExternalStore } from 'react';
import { type Change, type Id, Refused, scope, sentence } from 'scope';
import { v4 } from 'uuid';

/**
 * Words that somebody types in a note or a task. They are kept in the browser from the first key until the server has them, so
 * nothing is lost when the line breaks, the tab closes or the machine stops: the next page that this person opens sends them.
 * They become the same note and never a second one. If somebody has thrown the note away meanwhile, or has written something else
 * in it, they go into a new one like it.
 */
export type Words = {
  id: Id;
  kind: 'note' | 'task';
  body: string;
  /** The same as the editor keeps it. */
  blocks?: string;
  /** Which kind of note it is, for one that is begun here. */
  sort?: Sort;
  /** The record that a new note is about, and the id of the link to it. */
  about?: Id;
  link?: Id;
  /** Whether the server has the note, and whether it has these very words. */
  made: boolean;
  sent: boolean;
  /** What stood in the note when they were begun. The plain text is enough, since that is other whenever anything is. */
  from?: Plain;
  /** What is on its way. As long as nobody knows whether it came, the very same is sent again before anything newer. */
  sending?: {
    call: Id;
    to: Id;
    from?: Plain;
    body: string | null;
    blocks?: string | null;
    sort?: Sort;
  };
};

export type Plain = { body: string | null };

export const SORTS = ['note', 'call', 'meeting', 'email'] as const;
export type Sort = (typeof SORTS)[number];

/** How it goes with them: on their way, there, or refused with a sentence. */
export type State = { words: Words; sorry?: string };

const AFTER = 1_000;
const AT_MOST = 30_000;

const all = new Map<Id, State>();
/** Where words went whose note was thrown away. */
const moved = new Map<Id, Id>();
const timers = new Map<Id, ReturnType<typeof setTimeout>>();
const tries = new Map<Id, number>();
const listeners = new Set<() => void>();
let whose = '';

const keyOf = (id: Id) => `scope-words:${whose}:${id}`;

const kept = <T>(work: () => T): T | undefined => {
  try {
    return work();
  } catch {
    // The browser keeps nothing here, or has no room. The words are still in this page.
    return undefined;
  }
};

const now = (id: Id): Id => {
  const next = moved.get(id);

  return next === undefined ? id : now(next);
};

const put = (state: State) => {
  const { words } = state;
  all.set(words.id, state);
  kept(() =>
    words.sent
      ? localStorage.removeItem(keyOf(words.id))
      : localStorage.setItem(keyOf(words.id), JSON.stringify(words)),
  );
  for (const listener of listeners) listener();
};

export const wordsOf = (id: Id): State | undefined => all.get(now(id));

/** The note that each box is writing, which the box shows again when somebody comes back to it. */
const boxes = new Map<Id, Id>();
export const inBox = (about: Id) => boxes.get(about);

/** Lets go of words that are where they should be. Others stay, and their box shows them again. */
export const forget = (id: Id) => {
  const words = wordsOf(id)?.words;
  if (words === undefined) return;
  if (!words.sent) {
    left.add(words.id);

    return;
  }
  if (words.about !== undefined && boxes.get(words.about) === words.id)
    boxes.delete(words.about);
  left.delete(words.id);
  all.delete(words.id);
  for (const listener of listeners) listener();
};
/** Words that a box was closed on before they were sent. */
const left = new Set<Id>();

const soon = (id: Id, after = AFTER) => {
  clearTimeout(timers.get(id));
  timers.set(
    id,
    setTimeout(() => void send(id), after),
  );
};

/** Keeps the words as they are now, and sends them when nothing more has been typed for a second. */
export const write = (words: Omit<Words, 'sent' | 'sending'>) => {
  left.delete(words.id);
  if (words.about !== undefined) boxes.set(words.about, words.id);
  const { from, sending }: Partial<Words> =
    all.get(words.id)?.words ?? words;
  put({ words: { ...words, from, sending, sent: false } });
  soon(words.id);
};

export const plainOf = (body: unknown): Plain => ({
  body: String(body ?? '') || null,
});

const linked = (item: Id, target: Id, id: Id = v4()): Change => ({
  kind: 'about',
  id,
  make: true,
  set: { item, target },
});

const change = (changes: Change[], id?: Id) =>
  scope.act('change', { changes }, { id });

const isRefused = (error: unknown, code: Refused['refusal']['code']) =>
  error instanceof Refused && error.refusal.code === code;

/** What a new note or task gets from the one that it takes the place of, with its links to everything that somebody linked it to. */
const likeIt = async (
  { kind, id, about }: Words,
  to: Id,
  trashed: boolean,
) => {
  const where = { field: 'id', is: id };
  const { rows } =
    kind === 'note'
      ? await scope.find('note', {
          fields: ['heading', 'sort', 'happened'],
          where,
          trashed,
        })
      : await scope.find('task', {
          fields: ['title', 'owner', 'due', 'state'],
          where,
          trashed,
        });
  const { rows: links } = await scope.find('about', {
    fields: ['target', 'made_via'],
    where: { field: 'item', is: id },
  });
  const targets = links
    .filter(({ made_via }) => made_via !== 'on-the-account')
    .flatMap(({ target }) => target?.id ?? []);

  return {
    set: Object.fromEntries(
      Object.entries(rows[0] ?? {})
        .filter(([field]) => field !== 'id')
        .map(([field, value]) => [
          field,
          typeof value === 'object' && value !== null && 'id' in value
            ? value.id
            : value,
        ]),
    ),
    links: [
      ...new Set(about === undefined ? targets : [about, ...targets]),
    ].map((target) => linked(to, target)),
  };
};

type Sending = NonNullable<Words['sending']>;

/** Has the server take what is on its way, and says which note it is in. */
const taken = async (
  words: Words,
  { call, to, from, ...set }: Sending,
): Promise<Id> => {
  const { id, kind, about, link } = words;

  if (!words.made) {
    const links = about === undefined ? [] : [linked(id, about, link)];
    try {
      await change([{ kind, id, make: true, set }, ...links], call);

      return id;
    } catch (error) {
      if (!isRefused(error, 'taken')) throw error;
      // It is there: the page before this one was closed too soon to hear it.
      for (const one of links)
        await change([one]).catch((other: unknown) => {
          if (!isRefused(other, 'taken')) throw other;
        });
    }
  }
  try {
    await change([{ kind, id, set, from }], words.made ? call : undefined);

    return id;
  } catch (error) {
    const isGone = isRefused(error, 'unknown');
    if (!isGone && !isRefused(error, 'moved')) throw error;
    const { set: like, links } = await likeIt(words, to, isGone);
    await change([
      { kind, id: to, make: true, set: { ...like, ...set } },
      ...links,
    ]).catch((other: unknown) => {
      // It came the last time, and only the answer was lost.
      if (!isRefused(other, 'taken')) throw other;
    });

    return to;
  }
};

/** One page at a time sends the words of a note, so that an older text never comes after a newer one. */
const alone = <T>(id: Id, work: () => Promise<T>) =>
  navigator.locks === undefined
    ? work()
    : (navigator.locks.request(keyOf(id), work) as Promise<T>);

const isNothing = ({ made, body }: Words) => !made && body.trim() === '';

const same = (words: Words, { body, blocks, sort }: Sending) =>
  (words.body || null) === body &&
  (words.blocks || null) === (blocks ?? null) &&
  words.sort === sort;

const turns = new Map<Id, Promise<void>>();

/** Sends what has not been sent. Whoever waits for it is told how that went by `wordsOf`. */
export const send = (first: Id): Promise<void> => {
  clearTimeout(timers.get(first));
  const turn = (turns.get(first) ?? Promise.resolve()).then(() =>
    alone(first, async () => {
      const state = wordsOf(first);
      if (state === undefined || state.words.sent) return;
      const { words } = state;
      if (isNothing(words)) return;
      const { body, blocks, sort, from } = words;
      const sending = words.sending ?? {
        body: body || null,
        ...(blocks !== undefined && { blocks: blocks || null }),
        ...(sort !== undefined && { sort }),
        from,
        call: v4(),
        to: v4(),
      };
      put({ ...state, words: { ...words, sending } });
      try {
        const id = await taken(words, sending);
        tries.delete(words.id);
        // Somebody may have gone on typing meanwhile.
        const latest = all.get(words.id)?.words ?? words;
        if (id !== words.id) {
          moved.set(words.id, id);
          all.delete(words.id);
          kept(() => localStorage.removeItem(keyOf(words.id)));
          if (words.about !== undefined) boxes.set(words.about, id);
          if (left.delete(words.id)) left.add(id);
        }
        const sent = same(latest, sending);
        put({
          words: {
            ...latest,
            id,
            made: true,
            sent,
            from: plainOf(sending.body),
            sending: undefined,
          },
        });
        if (!sent) soon(id);
        else if (left.has(id)) forget(id);
      } catch (error) {
        const away =
          !(error instanceof Refused) || error.refusal.code === 'busy';
        const latest = all.get(words.id)?.words ?? words;
        put({
          words: { ...latest, sending: away ? sending : undefined },
          sorry: sentence(error),
        });
        if (away) {
          const count = (tries.get(words.id) ?? 0) + 1;
          tries.set(words.id, count);
          soon(words.id, Math.min(AFTER * 2 ** count, AT_MOST));
        }
      }
    }),
  );
  turns.set(first, turn);

  return turn;
};

const sendAll = () => {
  for (const [id, { words }] of all) if (!words.sent) void send(id);
};

/** The words that the old program left in this browser, each under the record they were typed on. */
const OLD = 'twenty-note-draft:';
const ofOld = (key: string, text: string): Words | undefined => {
  const [, , member, , about, more] = key.split(':');
  if (member !== whose || about === undefined || more !== undefined)
    return undefined;
  const old = JSON.parse(text) as Partial<Record<string, unknown>>;
  if (typeof old.text !== 'string' || old.isSynced === true) return undefined;
  const known = typeof old.noteId === 'string' && old.noteId !== '';
  const sort = String(old.noteType).toLowerCase() as Sort;

  return {
    id: known ? (old.noteId as Id) : v4(),
    link: typeof old.linkId === 'string' ? old.linkId : v4(),
    kind: 'note',
    about,
    body: old.text,
    sort: SORTS.includes(sort) ? sort : 'note',
    made: known && old.isCreated === true && old.isLinked === true,
    sent: false,
  };
};

/** Takes up what this person's earlier pages did not get sent. */
export const begin = (member: Id) => {
  if (whose === member) return;
  whose = member;
  all.clear();
  boxes.clear();
  kept(() => {
    for (const key of Object.keys(localStorage)) {
      const text = localStorage.getItem(key);
      if (text === null) continue;
      const words = key.startsWith(OLD)
        ? kept(() => ofOld(key, text))
        : key.startsWith(keyOf(''))
          ? kept(() => JSON.parse(text) as Words)
          : undefined;
      if (words === undefined) continue;
      if (key.startsWith(OLD) || isNothing(words)) localStorage.removeItem(key);
      if (isNothing(words)) continue;
      put({ words });
      if (words.about !== undefined) boxes.set(words.about, words.id);
    }
  });
  sendAll();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => void listeners.delete(listener);
};

/** The words of a note as they are typed, in whichever tab, until they are forgotten. */
export const useWords = (id: Id | undefined) =>
  useSyncExternalStore(
    subscribe,
    useCallback(() => (id === undefined ? undefined : wordsOf(id)), [id]),
  );

if (typeof window !== 'undefined') {
  window.addEventListener('online', sendAll);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') sendAll();
  });
  // Another tab of this browser has the same note in its box.
  window.addEventListener('storage', ({ key, newValue }) => {
    if (whose === '' || key === null || !key.startsWith(keyOf(''))) return;
    const state = all.get(key.slice(keyOf('').length));
    if (state === undefined) return;
    const words =
      newValue === null
        ? {
            ...state.words,
            made: true,
            sent: true,
            from: plainOf(state.words.body),
            sending: undefined,
          }
        : kept(() => JSON.parse(newValue) as Words);
    if (words === undefined) return;
    all.set(words.id, { words });
    for (const listener of listeners) listener();
  });
}
