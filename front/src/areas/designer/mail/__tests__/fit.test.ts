import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { t } from '../../lib/text.ts';
import { highest } from '../../ui/refusal.ts';
import { patchPage, withBox } from '../document.ts';
import { Editor } from '../editor.svelte.ts';
import { designDoc, emailDoc } from './examples.ts';
import { misfitsIn, say } from '../fit.ts';
import { newPart } from '../kinds.ts';
import { type Brand, type Section, column, limits, section, wholeDesign } from '../model.ts';

const brand: Brand = { name: 'Exempel', colors: { accent: '#e5004f', accent2: '#5b2a86', button: '#e5004f', ink: '#24121a', paper: '#f4f1ee' }, headFont: 'helvetica', textFont: 'georgia', preferencesUrl: 'https://company.example/val', prefs: 'Choose mailings', sender: 'Exempel, Lund', unsub: 'Unsubscribe', why: 'You are a customer' };

const card = newPart('consultant', { role: 'Developer' });

const narrow = (share: number) => section([{ ...column(card), share }, { ...column(newPart('spacer')), share: 1200 - share }]);

const refused = (part: string) => t('That does not work, because then {part} would not fit{where}.', { part, where: '' });

test('a change that leaves a part without room is refused with a sentence that names the part, and nothing changes', () => {
  const editor = new Editor(emailDoc([narrow(250)]), brand, []);
  const before = editor.doc;

  editor.patch(withBox(card, { px: 20 }));

  assert.deepEqual(editor.said, { words: refused(t('the consultant card')), list: false });
  assert.equal(editor.doc, before);
});

test('a part added from the list where it has no room is refused at the list', () => {
  const editor = new Editor(emailDoc([narrow(250)]), brand, []);

  editor.select({ layer: 'part', section: '', part: card.id });
  editor.add({ kind: 'part', type: 'event' });

  assert.deepEqual(editor.said, { words: refused(t('the event box')), list: true });
});

test('a control stops at the most its column has room for, says why one step further, and trying changes nothing', () => {
  const editor = new Editor(emailDoc([narrow(250)]), brand, []);
  const before = editor.doc;
  const side = (px: number) => editor.attempt(() => editor.patch(withBox(card, { px })), 'more');
  const most = highest(limits.PartSide, 0, (px) => side(px) === undefined);

  assert.ok(most > 0 && most < limits.PartSide.max, `${most}`);
  assert.equal(side(most + 1), t('No more, because then {part} would not fit{where}.', { part: t('the consultant card'), where: '' }));
  assert.equal(editor.doc, before);
  assert.equal(editor.said, undefined);
});

test('a design does not change in a way that leaves a part of a draft that follows it without room', () => {
  const editor = new Editor(designDoc(), brand, []);
  const page = editor.doc.kind === 'design' ? editor.doc.content.page : undefined;

  editor.followers = [{ name: 'November', sections: [narrow(220)] }];

  assert.ok(page);
  assert.equal(editor.misfit(patchPage(editor.doc, { ...page, sectionX: limits.SectionSide.min }))?.email, undefined);
  assert.equal(editor.misfit(patchPage(editor.doc, { ...page, gap: limits.ColumnGap.max }))?.email, 'November');
});

test('a stored part that does not fit is known when it opens and says what to change, and other changes still save', () => {
  const editor = new Editor(emailDoc([narrow(150)]), brand, []);
  const [misfit] = editor.misfits;

  assert.equal(misfit?.part.id, card.id);
  assert.ok(misfit && say(misfit, 'stored').includes(t('the consultant card')));

  editor.change({ ...editor.doc, name: 'Kvar' });

  assert.equal(editor.doc.name, 'Kvar');
});

test('a part has room here when it has on the server', () => {
  const cases: { design: unknown; sections: Section[]; without: { part: string; phone: boolean }[] }[] = JSON.parse(readFileSync('../server/designer/room.json', 'utf8'));

  for (const { design, sections, without } of cases) assert.deepEqual(misfitsIn(wholeDesign(design), sections).map(({ part, phone }) => ({ part: part.id, phone })), without);
});
