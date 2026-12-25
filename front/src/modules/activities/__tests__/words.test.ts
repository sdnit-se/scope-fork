import { type Change, Refused, type Refusal } from 'scope';

const ME = 'c0a80101-0000-4000-8000-000000000001';
const COMPANY = 'c0a80101-0000-4000-8000-000000000002';
const NOTE = 'c0a80101-0000-4000-8000-000000000003';
const LINK = 'c0a80101-0000-4000-8000-000000000004';

/** A server that keeps notes and links the way the real one does. */
const server = () => {
  const there = new Map<string, Record<string, unknown>>();
  const heard: Change[][] = [];
  const how: { fails: 'before' | 'after' | undefined; takes: number } = {
    fails: undefined,
    takes: 0,
  };
  const refuse = (code: Refusal['code']) =>
    new Refused({ code, sentence: code });

  const calls = new Map<string, string>();

  const act = async (
    _name: 'change',
    { changes }: { changes: Change[] },
    { id: call = '' }: { id?: string } = {},
  ) => {
    if (how.takes > 0) await new Promise((next) => setTimeout(next, how.takes));
    if (how.fails === 'before') throw refuse('busy');
    const answer = { answer: { touched: changes.length } };
    // The same call is done once.
    if (calls.has(call)) {
      if (calls.get(call) !== JSON.stringify(changes)) throw refuse('taken');
      return answer;
    }
    heard.push(changes);
    const all = changes.map((one) => ({ ...one, id: one.id ?? '' }));
    for (const { id, make } of all) {
      if (make === true && there.has(id)) throw refuse('taken');
      if (make !== true && (!there.has(id) || there.get(id)?.trashed === true))
        throw refuse('unknown');
    }
    for (const { id, from } of all)
      for (const [field, value] of Object.entries(from ?? {}))
        if ((there.get(id)?.[field] ?? null) !== value) throw refuse('moved');
    for (const { kind, id, set, trash } of all)
      there.set(id, {
        ...there.get(id),
        kind,
        ...(set as Record<string, unknown>),
        ...(trash !== undefined && { trashed: trash }),
      });
    if (call !== '') calls.set(call, JSON.stringify(changes));
    if (how.fails === 'after') throw refuse('busy');

    return answer;
  };
  const find = async (
    kind: string,
    ask: { where: { is: string }; trashed?: boolean },
  ) => ({
    rows: [...there.entries()]
      .filter(([id, row]) =>
        kind === 'about'
          ? row.item === ask.where.is
          : row.kind === kind &&
            id === ask.where.is &&
            (row.trashed ?? false) === (ask.trashed ?? false),
      )
      .map(([id, row]) =>
        kind === 'about'
          ? { id, target: { id: row.target }, made_via: row.made_via ?? null }
          : {
              id,
              body: row.body ?? null,
              heading: row.heading ?? null,
              sort: row.sort ?? null,
              happened: row.happened ?? null,
            },
      ),
    rests: [],
  });
  const notes = () =>
    [...there.values()].filter(
      ({ kind, trashed }) => kind === 'note' && trashed !== true,
    );

  return { there, heard, how, act, find, notes };
};

let world: ReturnType<typeof server>;

/** A tab that nobody looks at hears late what another one has kept, and one that somebody looks at nearly at once. */
const LATE = 1_700;
const SOON = 20;
type Tab = { hears: (event: StorageEvent) => void; after: number };
const open: Tab[] = [];
const listens: (() => void)[] = [];
/** One at a time sends the words of a note. */
let turn: Promise<unknown> = Promise.resolve();

/** All pages are closed. They do nothing more, and a lock is let go of when its page is closed. */
const close = () => {
  for (const stop of listens.splice(0)) stop();
  open.length = 0;
  turn = Promise.resolve();
  jest.clearAllTimers();
};

/** A page that is opened anew: it knows only what the browser and the server have kept. */
const page = async () => {
  jest.resetModules();
  jest.doMock('scope', () => ({
    Refused,
    sentence: (error: Refused) => error.refusal.sentence,
    scope: { act: world.act, find: world.find },
  }));
  const added = jest.spyOn(window, 'addEventListener');
  const words = await import('@/activities/words');
  for (const [name, hears] of added.mock.calls) {
    const stop = () => window.removeEventListener(name, hears);
    if (name === 'storage') {
      stop();
      open.push({ hears: hears as Tab['hears'], after: SOON });
    } else listens.push(stop);
  }
  added.mockRestore();
  words.begin(ME);
  await settled();

  return words;
};

const settled = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
const pass = async (ms: number) => {
  jest.advanceTimersByTime(ms);
  await settled();
};

/** The same in small steps, so that what waits for something else has its turn. */
const long = async (ms: number) => {
  for (let gone = 0; gone < ms; gone += 50) await pass(50);
};

const typed = (body: string) => ({
  id: NOTE,
  kind: 'note' as const,
  link: LINK,
  about: COMPANY,
  sort: 'note' as const,
  body,
  made: false,
});

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ['queueMicrotask'] });
  localStorage.clear();
  world = server();
});
afterEach(() => {
  close();
  jest.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'locks');
  jest.useRealTimers();
});

test('words are one note with its link a second after the last key, and are then no longer kept here', async () => {
  const words = await page();
  words.write(typed('He'));
  await pass(500);
  words.write(typed('Hello'));
  await pass(900);
  expect(world.notes()).toEqual([]);
  expect(localStorage).toHaveLength(1);
  await pass(200);
  expect(world.notes()).toMatchObject([{ body: 'Hello', sort: 'note' }]);
  expect(world.there.get(LINK)).toMatchObject({ item: NOTE, target: COMPANY });
  expect(words.wordsOf(NOTE)?.words).toMatchObject({ made: true, sent: true });
  await pass(10_000);
  expect(localStorage).toHaveLength(0);
});

test('a page that is closed before anything was sent leaves the words to the next, which shows them in the box until they are filed', async () => {
  (await page()).write(typed('Never sent'));
  const next = await page();
  expect(world.notes()).toMatchObject([{ body: 'Never sent' }]);
  expect(next.inBox(COMPANY)).toBe(NOTE);
  next.forget(NOTE);
  expect(next.inBox(COMPANY)).toBeUndefined();
  await page();
  expect(world.notes()).toHaveLength(1);
});

test('an answer that is lost makes no second note, and what was typed meanwhile comes too', async () => {
  const words = await page();
  world.how.fails = 'after';
  words.write(typed('One'));
  await pass(1_000);
  expect(words.wordsOf(NOTE)).toMatchObject({
    sorry: 'busy',
    words: { sent: false },
  });
  words.write({ ...typed('One two'), made: false });
  world.how.fails = undefined;
  await pass(60_000);
  await pass(1_000);
  expect(world.notes()).toMatchObject([{ body: 'One two' }]);
  expect(
    [...world.there.values()].filter(({ kind }) => kind === 'about'),
  ).toHaveLength(1);
});

test('what somebody else wrote while the line was down stays, and the words are in a note beside it', async () => {
  const words = await page();
  words.write(typed('Before'));
  await pass(1_000);
  world.how.fails = 'before';
  words.write({ ...typed('Before the trip'), made: true });
  await pass(5_000);
  Object.assign(world.there.get(NOTE) ?? {}, { body: 'At the office' });
  world.how.fails = undefined;
  await page();
  await pass(60_000);
  expect(world.notes()).toMatchObject([
    { body: 'At the office' },
    { body: 'Before the trip' },
  ]);
});

test('one goes on in the same note however many answers are lost', async () => {
  const words = await page();
  words.write(typed('One'));
  await pass(1_000);
  world.how.fails = 'after';
  words.write({ ...typed('One two'), made: true });
  await pass(1_000);
  words.write({ ...typed('One two three'), made: true });
  await pass(5_000);
  world.how.fails = undefined;
  await pass(60_000);
  expect(world.notes()).toMatchObject([{ body: 'One two three' }]);
  words.write({ ...typed('One two three four'), made: true });
  await pass(1_000);
  expect(world.notes()).toMatchObject([{ body: 'One two three four' }]);
});

test('words go on being sent for as long as the line is down, the latest last', async () => {
  const words = await page();
  world.how.fails = 'before';
  for (const body of ['a', 'ab', 'abc']) {
    words.write(typed(body));
    await pass(5_000);
  }
  expect(world.heard).toEqual([]);
  // Whoever leaves the record and comes back finds them in the box.
  words.forget(NOTE);
  expect(words.inBox(COMPANY)).toBe(NOTE);
  world.how.fails = undefined;
  await pass(60_000);
  await pass(1_000);
  expect(world.notes()).toMatchObject([{ body: 'abc' }]);
  expect(words.inBox(COMPANY)).toBeUndefined();
});

test('a note that a colleague has thrown away gets the words in a new one like it, linked to the same', async () => {
  const words = await page();
  words.write(typed('Before'));
  await pass(1_000);
  world.there.set('theirs', {
    kind: 'about',
    item: NOTE,
    target: 'somebody',
  });
  world.there.set('by rule', {
    kind: 'about',
    item: NOTE,
    target: 'the account',
    made_via: 'on-the-account',
  });
  Object.assign(world.there.get(NOTE) ?? {}, {
    trashed: true,
    heading: 'The boats',
  });
  words.write({ ...typed('Before and after'), made: true });
  await pass(1_000);
  expect(world.notes()).toMatchObject([
    { body: 'Before and after', heading: 'The boats' },
  ]);
  const now = words.wordsOf(NOTE)?.words.id ?? '';
  expect(now).not.toBe(NOTE);
  expect(
    [...world.there.values()]
      .filter(({ item }) => item === now)
      .map(({ target }) => target),
  ).toEqual([COMPANY, 'somebody']);
  // The box goes on in the new one.
  words.write({ ...typed('Still more'), id: now, made: true });
  await pass(1_000);
  expect(world.notes()).toMatchObject([{ body: 'Still more' }]);
});

test('whoever goes back to a note that a colleague had changed writes in that one, and not in the one that has their first words', async () => {
  const words = await page();
  words.write(typed('Before'));
  await pass(1_000);
  Object.assign(world.there.get(NOTE) ?? {}, { body: 'At the office' });
  words.write({ ...typed('Before the trip'), made: true });
  await long(3_000);
  words.forget(NOTE);
  words.write({ id: NOTE, kind: 'note', body: 'At the office at nine', from: { body: 'At the office' }, made: true });
  await long(3_000);
  expect(words.wordsOf(NOTE)?.words).toMatchObject({ id: NOTE, sent: true });
  expect(world.notes()).toMatchObject([{ body: 'At the office at nine' }, { body: 'Before the trip' }]);
});

test.each([
  ['is gone', {}, 0],
  ['stays when somebody has given it a title', { heading: 'Offer' }, 1],
  ['stays when somebody else has written in it', { body: 'Theirs' }, 1],
])('a note that was begun in the box and emptied again %s when the box is left', async (_, meanwhile, left) => {
  const words = await page();
  words.write(typed('The wrong customer'));
  await pass(1_000);
  expect(world.notes()).toHaveLength(1);
  words.write({ ...typed(''), made: true });
  await pass(1_000);
  Object.assign(world.there.get(NOTE) ?? {}, meanwhile);
  words.forget(NOTE);
  await long(3_000);
  expect(world.notes()).toHaveLength(left);
});

test('a box that is left before the emptied text was sent leaves nothing either', async () => {
  const words = await page();
  words.write(typed('The wrong customer'));
  await pass(1_000);
  words.write({ ...typed(''), made: true });
  words.forget(NOTE);
  await long(3_000);
  expect(world.notes()).toEqual([]);
});

test('what the old program left of a note goes on in it, or beside it when that says something else by now', async () => {
  for (const [id, body] of [['same', 'Called Kim'], ['other', 'Called Kim, who said no']]) {
    world.there.set(id, { kind: 'note', body });
    localStorage.setItem(
      `twenty-note-draft:w0:${ME}:person:about ${id}`,
      JSON.stringify({ text: 'Called Kim today', noteType: 'NOTE', noteId: id, linkId: `link ${id}`, isCreated: true, isLinked: true }),
    );
  }
  await page();
  await long(3_000);
  expect(world.notes()).toMatchObject([{ body: 'Called Kim today' }, { body: 'Called Kim, who said no' }, { body: 'Called Kim today' }]);
});

test('what the old program left in the browser is sent too, whatever it knew of it', async () => {
  const old = (record: string, draft: object) =>
    localStorage.setItem(
      `twenty-note-draft:w0:${ME}:opportunity:${record}`,
      JSON.stringify(draft),
    );
  world.there.set('half', { kind: 'note', body: 'half' });
  old('r1', { text: 'Never sent', noteType: 'CALL' });
  old('r2', {
    text: 'half and more',
    noteType: 'NOTE',
    noteId: 'half',
    linkId: 'half link',
    isCreated: true,
    isLinked: false,
  });
  old('r3', { text: 'All of it', noteType: 'NOTE', isSynced: true });
  localStorage.setItem(
    `twenty-note-draft:w0:somebody else:person:r4`,
    JSON.stringify({ text: 'Theirs', noteType: 'NOTE' }),
  );
  await page();
  expect(world.notes()).toMatchObject([
    { body: 'half and more' },
    { body: 'Never sent', sort: 'call' },
  ]);
  expect(world.there.get('half link')).toMatchObject({ target: 'r2' });
  expect([...world.there.values()].some(({ target }) => target === 'r1')).toBe(
    true,
  );
  await pass(10_000);
  expect(Object.keys(localStorage)).toEqual([
    `twenty-note-draft:w0:${ME}:opportunity:r3`,
    'twenty-note-draft:w0:somebody else:person:r4',
  ]);
});

test('a browser that keeps nothing still sends', async () => {
  const words = await page();
  const set = jest
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new Error('full');
    });
  words.write(typed('Hello'));
  await pass(1_000);
  set.mockRestore();
  expect(world.notes()).toMatchObject([{ body: 'Hello' }]);
});

/** Two tabs with the same note in the box, since the second was opened while the words of the first were on their way. */
const tabs = async () => {
  const { setItem, removeItem } = Storage.prototype;
  const tell = (key: string, newValue: string | null) => {
    for (const { hears, after } of open)
      setTimeout(
        () => hears(new StorageEvent('storage', { key, newValue })),
        after,
      );
  };
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key,
    text,
  ) {
    setItem.call(this, key, text);
    tell(key, text);
  });
  jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (
    this: Storage,
    key,
  ) {
    removeItem.call(this, key);
    tell(key, null);
  });
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request: (_: string, work: () => Promise<unknown>) =>
        (turn = turn.then(work)),
    },
  });
  const one = await page();
  world.how.fails = 'before';
  one.write(typed('a'));
  const other = await page();
  await long(100);
  world.how.fails = undefined;

  return [one, other] as const;
};

test('of two tabs with the same note none brings an older text back while the line comes and goes', async () => {
  for (let round = 0; round < 60; round++) {
    localStorage.clear();
    world = server();
    // The same rounds each time, and each of them another.
    let dice = round + 1;
    const throws = (sides: number) =>
      (dice = (dice * 48_271) % 2_147_483_647) % sides;
    const all = await tabs();
    let [text, made] = ['', false];
    for (let key = 0; key < 40; key++) {
      const nr = key < 20 ? 0 : 1;
      open[nr].after = SOON;
      open[1 - nr].after = LATE;
      // It takes a moment to go to the other tab, which hears of everything first.
      if (key === 20) await long(LATE);
      text += String.fromCharCode(97 + (key % 26));
      made = all[nr].wordsOf(NOTE)?.words.made ?? made;
      all[nr].write({ ...typed(text), made });
      world.how.takes = throws(3) * 600;
      if (throws(3) === 0) {
        world.how.fails = ([undefined, 'before', 'after'] as const)[throws(3)];
        window.dispatchEvent(new Event('online'));
      }
      await long(SOON);
      await pass(throws(2) === 0 ? throws(60) : throws(1_500));
      expect(all[nr].wordsOf(NOTE)?.words.body).toBe(text);
    }
    world.how.fails = undefined;
    for (let nr = 0; nr < 30; nr++) {
      if (throws(6) === 0) window.dispatchEvent(new Event('online'));
      await long(200);
    }
    await long(60_000);
    expect(world.notes()).toMatchObject([{ body: text }]);
    for (const at of all)
      expect(at.wordsOf(NOTE)?.words).toMatchObject({ body: text, sent: true });
    expect(localStorage).toHaveLength(0);
    close();
    jest.restoreAllMocks();
  }
});

test('a tab that has slept does not send older words after newer ones', async () => {
  const [one] = await tabs();
  await long(60_000);
  one.write({ ...typed('Hello'), made: true });
  await long(900);
  open[1].after = 60_000;
  one.write({ ...typed('Hello again'), made: true });
  await long(20_000);
  window.dispatchEvent(new Event('online'));
  await long(60_000);
  expect(world.notes()).toMatchObject([{ body: 'Hello again' }]);
});

test('a tab that has sent its words leaves newer ones that another tab has kept meanwhile', async () => {
  const [one, other] = await tabs();
  await long(60_000);
  open[0].after = LATE;
  world.how.takes = 5_000;
  one.write({ ...typed('Hello'), made: true });
  await long(LATE + 3_000);
  other.write({ ...typed('Hello again'), made: true });
  await long(1_500);
  expect(world.notes()).toMatchObject([{ body: 'Hello' }]);
  // The other tab is closed now, before it has sent anything.
  close();
  world.how.takes = 0;
  await page();
  await long(1_000);
  expect(world.notes()).toMatchObject([{ body: 'Hello again' }]);
});

test('newer words are kept again when older ones have taken their place in the very same moment', async () => {
  const [one, other] = await tabs();
  await long(60_000);
  const key = `scope-words:${ME}:${NOTE}`;
  const older = { ...one.wordsOf(NOTE)?.words, at: 1 };
  world.how.takes = 30_000;
  other.write({ ...typed('Hello'), made: true });
  localStorage.setItem(key, JSON.stringify(older));
  localStorage.removeItem(key);
  expect(localStorage).toHaveLength(0);
  await long(100);
  expect(localStorage.getItem(key)).toContain('Hello');
});
