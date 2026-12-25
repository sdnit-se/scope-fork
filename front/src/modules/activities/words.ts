import { useCallback, useSyncExternalStore } from 'react';
import { type Change, type Id, Refused, scope, sentence } from 'scope';
import { v4 } from 'uuid';


/**
 * Words that somebody types in a note or a task. They are kept in the browser from the first key until the server has them, so
 * nothing is lost when the line breaks, the tab closes or the machine stops: the next page that this person opens sends them.
 * They become the same note and never a second one. If somebody has thrown the note away meanwhile, or has written something else
 * in it, they go into a new one like it.
 *
 * Several tabs can have the same note. Whoever types writes the words, and the later ones are right. Whoever has the turn to send
 * writes what the server has of them. A tab reads what another one has written a moment later, so the two are kept apart.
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
  /** What stood in the note when they were begun. The plain text is enough, since that is other whenever anything is. */
  from?: Plain;
  /** Whether the server has the note, and whether it has these very words. */
  made: boolean;
  sent: boolean;
};

export type Plain = { body: string | null };

/** Words as they are kept, with when they were typed. */
type Text = Omit<Words, 'sent'> & { at: number };

/** What the server has of a note. */
type Known = {
  made: boolean;
  from?: Plain;
  /** Which words it has, by when they were typed. */
  at: number;
  /** What is on its way. As long as nobody knows whether it came, the very same is sent again before anything newer. */
  sending?: Sending;
  /** Each turn has a higher number. */
  turn: number;
};

type Sending = {
  call: Id;
  to: Id;
  at: number;
  from?: Plain;
  body: string | null;
  blocks?: string | null;
  sort?: Sort;
};

export const SORTS = ['note', 'call', 'meeting', 'email'] as const;
export type Sort = (typeof SORTS)[number];

/** How it goes with them: on their way, there, or not there with a sentence that says why. Unless they are refused they are sent again. */
export type State = { words: Words; sorry?: string; isRefused: boolean };

const AFTER = 1_000;
const AT_MOST = 30_000;
/** How long a tab may need to see what another one has written. */
const SEEN_AFTER = 50;
/** How long the browser keeps that words are sent, so that each tab learns of it. */
const KEPT_SENT = 10_000;

const texts = new Map<Id, Text>();
const knowns = new Map<Id, Known>();
/** The two together, as the page shows them. */
const all = new Map<Id, State>();
/** The notes whose latest words were typed in this very page. */
const typed = new Set<Id>();
/** Where words went whose note was thrown away. */
const moved = new Map<Id, Id>();
const timers = new Map<Id, ReturnType<typeof setTimeout>>();
const tries = new Map<Id, number>();
const listeners = new Set<() => void>();
let whose = '';

const wordsKey = (id: Id) => `scope-words:${whose}:${id}`;
const knownKey = (id: Id) => `scope-sent:${whose}:${id}`;

const kept = <T>(work: () => T): T | undefined => {
  try {
    return work();
  } catch {
    // The browser keeps nothing here, or has no room. The words are still in this page.
    return undefined;
  }
};

const read = <T>(key: string) =>
  kept(() => {
    const text = localStorage.getItem(key);

    return text === null ? undefined : (JSON.parse(text) as T);
  });
const keep = (key: string, value: unknown) =>
  kept(() => localStorage.setItem(key, JSON.stringify(value)));
const drop = (id: Id) =>
  kept(() => {
    localStorage.removeItem(wordsKey(id));
    localStorage.removeItem(knownKey(id));
  });

/** The latest words of a note, whichever tab they were typed in. */
const textOf = (id: Id) => {
  const [mine, there] = [texts.get(id), read<Text>(wordsKey(id))];

  return there !== undefined && there.at > (mine?.at ?? 0) ? there : mine;
};

const knownOf = (id: Id, { made, from }: Pick<Text, 'made' | 'from'>) => {
  const [mine, there] = [knowns.get(id), read<Known>(knownKey(id))];

  return there !== undefined && there.turn > (mine?.turn ?? 0)
    ? there
    : (mine ?? { made, from, at: 0, turn: 0 });
};

const now = (id: Id): Id => {
  const next = moved.get(id);

  return next === undefined ? id : now(next);
};

const show = (id: Id, sorry?: string) => {
  const text = texts.get(id);
  if (text === undefined) return;
  const { made, from, at, sending } = knownOf(id, text);
  all.set(id, {
    words: { ...text, made, from, sent: at >= text.at },
    sorry,
    isRefused: sorry !== undefined && sending === undefined,
  });
  for (const listener of listeners) listener();
};

/** Keeps what the server has of a note, and lets go of the words when it has the latest. */
const learn = (id: Id, known: Omit<Known, 'turn'>, sorry?: string) => {
  const turn = Math.max(Date.now(), (knowns.get(id)?.turn ?? 0) + 1);
  knowns.set(id, { ...known, turn });
  keep(knownKey(id), { ...known, turn });
  show(id, sorry);
  setTimeout(() => {
    const at = read<Text>(wordsKey(id))?.at ?? 0;
    if (known.at >= at && read<Known>(knownKey(id))?.turn === turn) drop(id);
  }, KEPT_SENT);
};

export const wordsOf = (id: Id): State | undefined => all.get(now(id));

/** The note that each box is writing, which the box shows again when somebody comes back to it. */
const boxes = new Map<Id, Id>();
export const inBox = (about: Id) => boxes.get(about);
/** Words that a box was closed on before they were sent. */
const left = new Set<Id>();

const leave = (id: Id) => {
  for (const one of [texts, knowns, all, typed, left]) one.delete(id);
};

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
  // A note that was begun in a box and emptied again would stand there with nothing in it, for everybody. The server says no when somebody
  // else has put something in it.
  if (words.about !== undefined && words.made && words.body.trim() === '')
    change([
      {
        kind: words.kind,
        id: words.id,
        trash: true,
        from: { ...words.from, heading: null },
      },
    ]).catch(() => undefined);
  leave(words.id);
  // Whoever goes back to the note that these did not get into writes in that one again.
  for (const from of moved.keys())
    if (now(from) === words.id) moved.delete(from);
  for (const listener of listeners) listener();
};

const soon = (id: Id, after = AFTER) => {
  clearTimeout(timers.get(id));
  timers.set(
    id,
    setTimeout(() => void send(id), after),
  );
};

/** Keeps the words as they are now, and sends them when nothing more has been typed for a second. */
export const write = (words: Omit<Words, 'sent'>) => {
  const { id, about } = words;
  left.delete(id);
  typed.add(id);
  if (about !== undefined) boxes.set(about, id);
  // The browser keeps for a while what was sent last. Whoever begins anew has before them what stands there now, and says so.
  if (!texts.has(id) && words.from !== undefined)
    knowns.set(id, { ...knownOf(id, words), from: words.from });
  const { made, from, at } = knownOf(id, words);
  const last = Math.max(at, textOf(id)?.at ?? 0);
  const text = { ...words, made, from, at: Math.max(Date.now(), last + 1) };
  texts.set(id, text);
  keep(wordsKey(id), text);
  show(id);
  soon(id);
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
const likeIt = async ({ kind, id, about }: Text, to: Id, trashed: boolean) => {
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

/**
 * What stands in a note, for words that the old program left without what they were begun from. They go into it when they go on from that,
 * and else into a new one beside it.
 */
const begunFrom = async (
  kind: Words['kind'],
  id: Id,
  body: string | null,
): Promise<Plain> => {
  const where = { field: 'id', is: id };
  const { rows } = await scope.find(kind, { fields: ['body'], where });
  const there = plainOf(rows[0]?.body);

  return body?.startsWith(there.body?.trim() ?? '') ? there : { body: null };
};

/** Has the server take what is on its way, and says which note it is in. */
const taken = async (
  words: Text,
  made: boolean,
  { call, to, from, at: _, ...set }: Sending,
): Promise<Id> => {
  const { id, kind, about, link } = words;

  if (!made) {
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
    await change(
      [{ kind, id, set, from: from ?? (await begunFrom(kind, id, set.body)) }],
      made && from ? call : undefined,
    );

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
    : (navigator.locks.request(wordsKey(id), async () => {
        await new Promise((next) => setTimeout(next, SEEN_AFTER));

        return work();
      }) as Promise<T>);

const isNothing = ({ body }: Text, made: boolean) =>
  !made && body.trim() === '';

const sendNow = async (id: Id) => {
  const mine = texts.get(id);
  if (mine === undefined) return;
  const text = textOf(id) ?? mine;
  const known = knownOf(id, text);
  if (text !== mine) typed.delete(id);
  texts.set(id, text);
  knowns.set(id, known);
  show(id, all.get(id)?.sorry);
  if (known.at >= text.at || isNothing(text, known.made)) return;
  if (!typed.has(id) && read(wordsKey(id)) === undefined) {
    // The tab that they were typed in has sent them, and this one has slept since.
    knowns.set(id, { ...known, made: true, at: text.at });
    show(id);

    return;
  }

  const { body, blocks, sort, at } = text;
  const sending = known.sending ?? {
    call: v4(),
    to: v4(),
    at,
    from: known.from,
    body: body || null,
    ...(blocks !== undefined && { blocks: blocks || null }),
    ...(sort !== undefined && { sort }),
  };
  learn(id, { ...known, sending }, all.get(id)?.sorry);
  try {
    const to = await taken(text, known.made, sending);
    tries.delete(id);
    // Somebody may have gone on typing meanwhile.
    const latest = textOf(id) ?? text;
    if (to !== id) {
      const [isTyped, isLeft] = [typed.has(id), left.has(id)];
      moved.set(id, to);
      leave(id);
      drop(id);
      if (isTyped) typed.add(to);
      if (isLeft) left.add(to);
      if (text.about !== undefined) boxes.set(text.about, to);
      texts.set(to, { ...latest, id: to });
      keep(wordsKey(to), { ...latest, id: to });
    }
    learn(to, { made: true, from: plainOf(sending.body), at: sending.at });
    if (latest.at > sending.at) soon(to);
    else if (left.has(to)) forget(to);
  } catch (error) {
    const isAway = !(error instanceof Refused) || error.refusal.code === 'busy';
    learn(
      id,
      { ...known, sending: isAway ? sending : undefined },
      sentence(error),
    );
    if (!isAway) return;
    const count = (tries.get(id) ?? 0) + 1;
    tries.set(id, count);
    soon(id, Math.min(AFTER * 2 ** count, AT_MOST));
  }
};

const turns = new Map<Id, Promise<void>>();

/** Sends what has not been sent. Whoever waits for it is told how that went by `wordsOf`. */
export const send = (first: Id): Promise<void> => {
  clearTimeout(timers.get(first));
  const turn = (turns.get(first) ?? Promise.resolve()).then(() =>
    alone(first, () => sendNow(now(first))),
  );
  turns.set(first, turn);

  return turn;
};

/** Ends when the server has the words or has refused them, however long it is away. */
export const settled = (id: Id) =>
  new Promise<void>((done) => {
    const look = () => {
      const state = wordsOf(id);
      if (state && !state.words.sent && !state.isRefused) return;
      listeners.delete(look);
      done();
    };
    listeners.add(look);
    look();
  });

const sendAll = () => {
  for (const [id, { words }] of all) if (!words.sent) void send(id);
};

/** The words that the old program left in this browser, each under the record they were typed on. */
const OLD = 'twenty-note-draft:';
const ofOld = (key: string, text: string): Text | undefined => {
  const [, , member, , about, more] = key.split(':');
  if (member !== whose || about === undefined || more !== undefined)
    return undefined;
  const old = JSON.parse(text) as Partial<Record<string, unknown>>;
  if (typeof old.text !== 'string' || old.text.trim() === '') return undefined;
  if (old.isSynced === true) return undefined;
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
    at: Date.now(),
  };
};

/** Takes up what this person's earlier pages did not get sent. */
export const begin = (member: Id) => {
  if (whose === member) return;
  whose = member;
  for (const one of [texts, knowns, all, typed, boxes, left]) one.clear();
  kept(() => {
    for (const key of Object.keys(localStorage)) {
      const isOld = key.startsWith(OLD);
      if (!isOld && !key.startsWith(wordsKey(''))) continue;
      const text = isOld
        ? kept(() => ofOld(key, localStorage.getItem(key) ?? ''))
        : read<Text>(key);
      if (text === undefined) continue;
      const { id, about } = text;
      const known = knownOf(id, text);
      if (isOld) localStorage.removeItem(key);
      if (known.at >= text.at || isNothing(text, known.made)) {
        drop(id);
        continue;
      }
      if (isOld) typed.add(id);
      if (isOld) keep(wordsKey(id), text);
      if (about !== undefined) boxes.set(about, id);
      texts.set(id, text);
      show(id);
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
  // Another tab of this browser has the same note in its box. What it says can be older than what is typed here meanwhile.
  window.addEventListener('storage', ({ key, newValue }) => {
    const id = key?.split(':')[2];
    if (id === undefined || whose === '') return;
    const mine = texts.get(id);
    if (mine === undefined) return;
    if (key === wordsKey(id)) {
      const at = kept(() => (JSON.parse(newValue ?? '') as Text).at) ?? 0;
      const latest = textOf(id) ?? mine;
      if (latest !== mine) typed.delete(id);
      // Older words have taken the place of these.
      else if (at < mine.at && typed.has(id) && !wordsOf(id)?.words.sent)
        keep(key, mine);
      texts.set(id, latest);
    } else if (key === knownKey(id)) knowns.set(id, knownOf(id, mine));
    else return;
    show(id, all.get(id)?.sorry);
    if (left.has(id)) forget(id);
  });
}
