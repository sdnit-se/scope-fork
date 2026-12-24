import { type Change, Refused, type Refusal } from 'scope';

const ME = 'c0a80101-0000-4000-8000-000000000001';
const COMPANY = 'c0a80101-0000-4000-8000-000000000002';
const NOTE = 'c0a80101-0000-4000-8000-000000000003';
const LINK = 'c0a80101-0000-4000-8000-000000000004';

/** A server that keeps notes and links the way the real one does. */
const server = () => {
  const there = new Map<string, Record<string, unknown>>();
  const heard: Change[][] = [];
  const how: { fails: 'before' | 'after' | undefined } = { fails: undefined };
  const refuse = (code: Refusal['code']) =>
    new Refused({ code, sentence: code });

  const calls = new Map<string, string>();

  const act = async (
    _name: 'change',
    { changes }: { changes: Change[] },
    { id: call = '' }: { id?: string } = {},
  ) => {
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
    for (const { kind, id, set } of all)
      there.set(id, {
        ...there.get(id),
        kind,
        ...(set as Record<string, unknown>),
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
            (row.trashed ?? false) === ask.trashed,
      )
      .map(([id, row]) =>
        kind === 'about'
          ? { id, target: { id: row.target }, made_via: row.made_via ?? null }
          : {
              id,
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

/** A page that is opened anew: it knows only what the browser and the server have kept. */
const page = async () => {
  jest.resetModules();
  jest.doMock('scope', () => ({
    Refused,
    sentence: (error: Refused) => error.refusal.sentence,
    scope: { act: world.act, find: world.find },
  }));
  const words = await import('@/activities/words');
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
afterEach(() => jest.useRealTimers());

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
  expect(localStorage).toHaveLength(0);
  expect(words.wordsOf(NOTE)?.words).toMatchObject({ made: true, sent: true });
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
