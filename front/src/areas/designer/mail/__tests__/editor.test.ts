import assert from 'node:assert/strict';

import { bodyOf } from '../document.ts';
import { Editor } from '../editor.svelte.ts';
import { designDoc, emailDoc, look, para, run } from './examples.ts';
import { newPart } from '../kinds.ts';
import { type Brand, type Doc, type SavedSection, column, section } from '../model.ts';

const brand: Brand = { name: 'Exempel', colors: { accent: '#e5004f', accent2: '#5b2a86', button: '#e5004f', ink: '#24121a', paper: '#f4f1ee' }, headFont: 'helvetica', textFont: 'georgia', preferencesUrl: 'https://company.example/val', prefs: 'Choose mailings', sender: 'Exempel, Lund', unsub: 'Unsubscribe', why: 'You are a customer' };

const saved: SavedSection = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Invitation',
  content: section([column(newPart('heading', { text: [run('Welcome'), run(' to breakfast')] }), newPart('text', { text: [para(run('Our treat'))] }), newPart('image', { src: 'a'.repeat(64), alt: 'Coffee' }))]),
};

const added = (doc: Doc) => {
  const editor = new Editor(doc, brand, []);

  editor.add({ kind: 'saved', saved });

  return JSON.stringify(bodyOf(editor.doc));
};

test('a saved section goes into an e-mail with its words and pictures, and into a design as its arrangement only', () => {
  const words = ['Welcome', 'Our treat', 'Coffee', 'a'.repeat(64)];

  assert.deepEqual(words.map((one) => added(emailDoc([])).includes(one)), [true, true, true, true]);
  assert.deepEqual(words.map((one) => added(designDoc()).includes(one)), [false, false, false, false]);
  assert.match(added(designDoc()), /"type":"heading".*"type":"text".*"type":"image"/);
});

test('in a design a logo goes to the header, and a picture stays out of its own sections with a sentence', () => {
  const editor = new Editor(designDoc([section([column(newPart('text'))])], look({ header: null })), brand, []);
  editor.add({ kind: 'part', type: 'logo' });

  const header = editor.doc.kind === 'design' ? editor.doc.content.header : undefined;

  assert.equal(header?.cols[0]?.parts[0]?.type, 'logo');
  assert.doesNotMatch(JSON.stringify(bodyOf(editor.doc)), /"logo"/);
  assert.equal(editor.selection.layer === 'part' && editor.selection.section, header?.id);

  const before = editor.doc;

  editor.land(editor.make({ kind: 'part', type: 'image', values: { src: 'a'.repeat(64) } }), { at: 'in', section: bodyOf(before)[0]?.id ?? '', column: 0, index: 0 });

  assert.equal(editor.doc, before);
  assert.match(editor.said?.words ?? '', /^\p{Lu}.*\.$/u);
  assert.equal(editor.said?.list, false);

  editor.undo();
  assert.equal(editor.doc.kind === 'design' && editor.doc.content.header, null);
  editor.redo();
  assert.deepEqual(editor.doc, before);
});

test('a key that is held down takes away the part that is marked, and not its section after it', () => {
  const divider = newPart('divider');
  const editor = new Editor(emailDoc([section([column(newPart('text', { text: [para(run('Our treat'))] }), divider)])]), brand, []);
  editor.select({ layer: 'part', section: bodyOf(editor.doc)[0]?.id ?? '', part: divider.id });
  editor.remove();
  editor.remove();

  assert.match(JSON.stringify(bodyOf(editor.doc)), /Our treat/);
  assert.doesNotMatch(JSON.stringify(bodyOf(editor.doc)), /divider/);
});
