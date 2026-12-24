import assert from 'node:assert/strict';

import { PAUSE_MS, type Port, Saving, type Standing, retryAfter } from '../saving.ts';
import type { No, Outcome, Write } from '../store.ts';
import { Unsaved } from '../unsaved.ts';

type Saved = { revision: number };

type Sent = { write: Write; closing: boolean; answer: (outcome: Outcome<Saved>) => Promise<void> };

function storage() {
  const held = new Map<string, string>();

  return {
    get length() {
      return held.size;
    },
    key: (at: number) => [...held.keys()][at] ?? null,
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
    removeItem: (key: string) => void held.delete(key),
  };
}

const stored = (revision: number): Saved => ({ revision });

const refusal = (code: No['code'], field?: string): No => ({ ok: false, code, field, message: 'No' });

function open(kept = new Unsaved('anna', 'email', 'e1', storage())) {
  const sent: Sent[] = [];
  const stood: Standing['is'][] = [];
  const waits: { run: () => void; ms: number; off: boolean }[] = [];
  const page = { subject: '' };

  const port: Port<Write, Saved> = {
    revision: 3,
    draft: (sequence) => ({ revision: saving.revision, saveId: { editor: 'tab-a', sequence }, name: 'November', content: { subject: page.subject, preheader: '', sections: [] } }),
    send: (write) =>
      new Promise((resolve) => {
        sent.push({ write, closing: false, answer: async (outcome) => (resolve(outcome), await Promise.resolve(), await Promise.resolve()) });
      }),
    last: (write) => void sent.push({ write, closing: true, answer: () => Promise.resolve() }),
    keep: (write) => kept.keep(write),
    forget: (write) => kept.forget(write),
    standing: (now) => stood.push(now.is),
    later: (run, ms) => {
      const wait = { run, ms, off: false };

      waits.push(wait);

      return () => (wait.off = true);
    },
  };

  const saving = new Saving(port);

  return {
    saving,
    sent,
    stood,
    kept,
    write: (subject: string) => ((page.subject = subject), saving.touch()),
    pass: () => waits.findLast((wait) => !wait.off)?.run(),
    waiting: () => waits.findLast((wait) => !wait.off)?.ms,
  };
}

const subjects = (sent: readonly Sent[]) => sent.map((each) => ('subject' in each.write.content ? each.write.content.subject : ''));

const keptSubject = (kept: Unsaved) => kept.left().map((left) => ('subject' in left.write.content ? left.write.content.subject : ''))[0];

test('a change is kept in the browser at once, saved after a pause, and forgotten there when the server has it', async () => {
  const { saving, sent, stood, kept, write, pass, waiting } = open();

  write('Hi');

  assert.deepEqual(kept.left().map((left) => left.write.content), [{ subject: 'Hi', preheader: '', sections: [] }]);
  assert.deepEqual([sent.length, waiting(), saving.clean], [0, PAUSE_MS, false]);

  pass();
  assert.deepEqual(sent[0]?.write, { revision: 3, saveId: { editor: 'tab-a', sequence: 1 }, name: 'November', content: { subject: 'Hi', preheader: '', sections: [] } });

  await sent[0]?.answer({ ok: true, body: stored(4) });
  assert.deepEqual([saving.revision, saving.clean, kept.left().length], [4, true, 0]);
  assert.deepEqual(stood, ['unsaved', 'saving', 'saved']);
});

test('one save is on its way at a time, and what was written meanwhile goes out next on the new revision', async () => {
  const { saving, sent, kept, write, pass } = open();

  write('Hi');
  pass();
  write('Hi t');
  write('Hi there');
  pass();
  assert.equal(sent.length, 1);

  await sent[0]?.answer({ ok: true, body: stored(4) });
  assert.deepEqual([saving.standing.is, kept.left().length], ['unsaved', 1]);

  pass();
  assert.deepEqual(subjects(sent), ['Hi', 'Hi there']);
  assert.deepEqual(sent[1]?.write.saveId, { editor: 'tab-a', sequence: 3 });
});

test('no number ever names two texts, so a save sent again by another page cannot be mistaken', () => {
  const { kept, write } = open();

  write('One');
  write('Two');

  assert.deepEqual(kept.left().map((left) => [left.write.saveId.sequence, left.write.content]), [[2, { subject: 'Two', preheader: '', sections: [] }]]);
});

test('when the server is not reached the words stay, and the same save goes out again, later each time', async () => {
  const { saving, sent, kept, pass, write, waiting } = open();

  write('Hi');
  pass();
  await sent[0]?.answer(refusal('busy'));
  assert.deepEqual([saving.standing.is, waiting(), kept.left().length], ['retrying', retryAfter(1), 1]);

  pass();
  await sent[1]?.answer(refusal('broken'));
  assert.deepEqual([waiting(), sent[1]?.write], [retryAfter(2), sent[0]?.write]);

  pass();
  await sent[2]?.answer({ ok: true, body: stored(4) });
  assert.deepEqual([saving.standing.is, kept.left().length], ['saved', 0]);
  assert.equal(retryAfter(20), 30_000);
});

test('a draft the server will not take stays on the page and in the browser, and the next change goes out', async () => {
  const { saving, sent, kept, write, pass } = open();

  write('{{');
  pass();
  await sent[0]?.answer(refusal('invalid'));
  assert.deepEqual([saving.standing, kept.left().length, sent.length], [{ is: 'refused', why: 'No' }, 1, 1]);

  write('{{firstName}}');
  assert.equal(saving.standing.is, 'unsaved');
  pass();
  await sent[1]?.answer({ ok: true, body: stored(4) });
  assert.equal(saving.standing.is, 'saved');
});

test('after someone else saved first, nothing more is sent, and each change is kept in the browser until the person chooses', async () => {
  const { saving, sent, kept, write, pass } = open();

  write('My text');
  pass();
  await sent[0]?.answer(refusal('moved'));
  assert.equal(saving.standing.is, 'conflict');

  write('My text, longer');
  pass();
  saving.close();
  assert.deepEqual([sent.length, keptSubject(kept), saving.standing.is], [1, 'My text, longer', 'conflict']);
  assert.equal(await saving.settle(), false);

  saving.abandon();
  assert.equal(kept.left().length, 0);
});

test('a save its designer’s later one overtook is not a conflict: the newest goes out again and is answered', async () => {
  const { saving, sent, kept, write, pass } = open();

  write('Hi');
  pass();
  write('Hi there');
  saving.close();
  await sent[0]?.answer(refusal('taken'));
  assert.equal(saving.standing.is, 'unsaved');

  pass();
  assert.deepEqual(sent[2]?.write, sent[1]?.write);
  await sent[2]?.answer({ ok: true, body: stored(4) });
  assert.deepEqual([saving.standing.is, saving.revision, kept.left().length], ['saved', 4, 0]);
});

test('an archived e-mail takes nothing more, and the words stay in the browser', async () => {
  const { saving, sent, kept, write, pass } = open();

  write('Hi');
  pass();
  await sent[0]?.answer(refusal('unknown', 'trashed_at'));
  assert.deepEqual(saving.standing, { is: 'gone', why: 'archived' });

  write('Hi again');
  assert.deepEqual([sent.length, keptSubject(kept)], [1, 'Hi again']);
});

test('somebody who was signed out meanwhile goes on where they were, and the words lie in the browser until then', async () => {
  const { saving, sent, kept, write, pass } = open();

  write('Written just before');
  pass();
  await sent[0]?.answer(refusal('signed-out'));
  assert.deepEqual([saving.standing.is, keptSubject(kept)], ['retrying', 'Written just before']);
});

test('settling sends once and gives up when it cannot be saved now', async () => {
  const { saving, sent, kept, write } = open();

  write('Written');

  const settled = saving.settle();

  for (let at = 0; at < 20; at += 1) await sent[at]?.answer(refusal('busy'));

  assert.deepEqual([await settled, sent.length, keptSubject(kept)], [false, 1, 'Written']);
});

test('a page that goes away sends the newest draft once more, also while a save is on its way', () => {
  const { saving, sent, write, pass } = open();

  write('Hi');
  pass();
  write('Hi there');
  saving.close();

  assert.deepEqual(sent.map((each, at) => [subjects(sent)[at], each.closing]), [['Hi', false], ['Hi there', true]]);
});

test('a designer that is taken down sends nothing more by itself, whatever the answer to what was on its way', async () => {
  const { saving, sent, kept, write, pass, waiting } = open();

  write('Hi');
  pass();
  saving.stop();
  await sent[0]?.answer(refusal('broken'));

  assert.deepEqual([sent.length, waiting(), kept.left().length], [1, undefined, 1], 'no retry is waited for, and the words lie in the browser');
});

test('settling sends at once and waits for the answer', async () => {
  const { saving, sent, write } = open();

  write('Hi');

  const settled = saving.settle();

  await Promise.resolve();
  assert.equal(sent.length, 1);
  await sent[0]?.answer({ ok: true, body: stored(4) });
  assert.equal(await settled, true);
});

test('what designers left unconfirmed is found again by the same member only, oldest first, until it is too old', () => {
  const browser = storage();
  const mine = new Unsaved('anna', 'email', 'e1', browser);
  const write = (editor: string, sequence: number): Write => ({ revision: 1, saveId: { editor, sequence }, name: 'N', content: { subject: editor, preheader: '', sections: [] } });

  mine.keep(write('tab-b', 1), 2000);
  mine.keep(write('tab-a', 4), 1000);
  new Unsaved('bertil', 'email', 'e1', browser).keep(write('tab-c', 1), 1500);
  new Unsaved('anna', 'design', 'e1', browser).keep(write('tab-d', 1), 1500);

  assert.deepEqual(mine.left(3000).map((left) => left.write.saveId.editor), ['tab-a', 'tab-b']);

  mine.forget(write('tab-a', 3));
  assert.equal(mine.left(3000).length, 2);
  mine.forget(write('tab-a', 4));
  assert.deepEqual(mine.left(3000).map((left) => left.write.saveId.editor), ['tab-b']);

  assert.deepEqual(mine.left(2000 + 91 * 24 * 60 * 60 * 1000), []);
  assert.equal(new Unsaved('bertil', 'email', 'e1', browser).left(3000).length, 1);
});

test('a draft kept under the prefix of before is moved to the new one the first time drafts are read', () => {
  const browser = storage();
  const left = { write: { revision: 1, saveId: { editor: 'tab-a', sequence: 2 }, name: 'N', content: { subject: 'Kept', preheader: '', sections: [] } }, at: 1000 };

  browser.setItem('shebang-epost-osparat:anna:email:e1:tab-a', JSON.stringify(left));

  assert.deepEqual(new Unsaved('anna', 'email', 'e1', browser).left(2000), [left]);
  assert.deepEqual(Array.from({ length: browser.length }, (_, at) => browser.key(at)), ['scope-unsaved:anna:email:e1:tab-a']);
});
