import assert from 'node:assert/strict';

import {
  designFrom,
  duplicatePart,
  duplicateSection,
  fresh,
  locate,
  movesOf,
  patchPage,
  patchPart,
  placePart,
  pressedInVain,
  placeSection,
  ratioWithLineAt,
  removePart,
  removeSection,
  sectionsOf,
  setColumns,
  setRatio,
  settle,
  sharesOf,
  withBox,
  withHeader,
} from '../document.ts';
import { t } from '../../lib/text.ts';
import { PAGE, designDoc, emailDoc, look, para, run } from './examples.ts';
import { begin, record, redo, undo } from '../history.ts';
import { newPart } from '../kinds.ts';
import { type Doc, type Part, type Section, column, section } from '../model.ts';

const laidOut = (doc: Doc): string[][][] => sectionsOf(doc).map((each) => each.cols.map((col) => col.parts.map((part) => part.type)));

const heading = () => newPart('heading', { text: [run('Rubrik')] });

const text = () => newPart('text', { text: [para(run('Text'))] });

const open = (...body: Section[]): Doc => emailDoc(body);

const shares = (doc: Doc) => sharesOf(sectionsOf(doc)[1]!);

test('a part dropped at the edge of a section becomes a section of its own', () => {
  const doc = open(section([column(heading())]));
  const dropped = placePart(doc, newPart('button'), { at: 'section', index: 2 });

  assert.deepEqual(laidOut(dropped), [[['logo']], [['heading']], [['button']], [['footer']]]);
  assert.deepEqual(laidOut(placePart(doc, newPart('button'), { at: 'section', index: 1 })), [[['logo']], [['button']], [['heading']], [['footer']]]);
});

test('a section of the e-mail never lands above the header or under the footer', () => {
  const doc = open(section([column(heading())]));

  assert.deepEqual(laidOut(placePart(doc, newPart('button'), { at: 'section', index: 0 })), [[['logo']], [['button']], [['heading']], [['footer']]]);
  assert.deepEqual(laidOut(placePart(doc, newPart('button'), { at: 'section', index: 4 })), [[['logo']], [['heading']], [['button']], [['footer']]]);
});

test('a part dropped beside another makes a column, up to four', () => {
  const first = section([column(heading())]);
  const doc = open(first);
  const beside = placePart(doc, newPart('image'), { at: 'side', section: first.id, column: 1 });

  assert.deepEqual(laidOut(beside)[1], [['heading'], ['image']]);
  assert.deepEqual(shares(beside), [100, 100]);
  assert.deepEqual(laidOut(placePart(doc, newPart('image'), { at: 'side', section: first.id, column: 0 }))[1], [['image'], ['heading']]);

  const full = [1, 2, 3].reduce((now) => placePart(now, text(), { at: 'side', section: first.id, column: 0 }), doc);

  assert.equal(shares(full).length, 4);
  assert.equal(placePart(full, text(), { at: 'side', section: first.id, column: 0 }), full);
});

test('a new column takes the average share, so the others keep theirs', () => {
  const wide = section([column(heading()), column(text())]);
  const doc = placePart(setRatio(open(wide), wide.id, [2, 1]), newPart('image'), { at: 'side', section: wide.id, column: 2 });

  assert.deepEqual(shares(doc), [800, 400, 600]);
});

test('a part moved inside its column changes place, and dropped where it stands changes nothing', () => {
  const [a, b, c] = [heading(), text(), newPart('button')];
  const home = section([column(a, b, c)]);
  const doc = open(home);
  const at = (index: number) => ({ at: 'in', section: home.id, column: 0, index }) as const;

  assert.deepEqual(laidOut(placePart(doc, a, at(3)))[1], [['text', 'button', 'heading']]);
  assert.deepEqual(laidOut(placePart(doc, c, at(0)))[1], [['button', 'heading', 'text']]);
  assert.equal(placePart(doc, b, at(1)), doc);
  assert.equal(placePart(doc, b, at(2)), doc);
});

test('moving the last part out of a column closes the column, and out of a section the section', () => {
  const [a, b] = [heading(), text()];
  const two = section([column(a), column(b)]);
  const other = section([column(newPart('button'))]);
  const doc = setRatio(open(two, other), two.id, [2, 1]);
  const moved = placePart(doc, b, { at: 'in', section: other.id, column: 0, index: 0 });

  assert.deepEqual(laidOut(moved), [[['logo']], [['heading']], [['text', 'button']], [['footer']]]);
  assert.deepEqual(shares(moved), [800]);
  assert.deepEqual(laidOut(placePart(moved, a, { at: 'in', section: other.id, column: 0, index: 0 })), [[['logo']], [['heading', 'text', 'button']], [['footer']]]);
});

test('removing the last part of a column closes it, and the last part of a section removes the section', () => {
  const [a, b] = [heading(), text()];
  const two = section([column(a), column(b)]);
  const doc = open(two);
  const one = removePart(doc, b.id);

  assert.deepEqual(laidOut(one)[1], [['heading']]);
  assert.deepEqual(shares(one), [100]);
  assert.deepEqual(laidOut(removePart(one, a.id)), [[['logo']], [['footer']]]);
});

test('a part that is alone in its column can still become a column on the other side', () => {
  const [a, b, c] = [heading(), text(), newPart('button')];
  const home = section([column(a), column(b), column(c)]);
  const doc = open(home);

  assert.deepEqual(laidOut(placePart(doc, a, { at: 'side', section: home.id, column: 3 }))[1], [['text'], ['button'], ['heading']]);
  assert.equal(placePart(doc, b, { at: 'side', section: home.id, column: 1 }), doc);
  assert.equal(placePart(doc, b, { at: 'side', section: home.id, column: 2 }), doc);
});

test('sections change place, are copied and removed, and the footer always stays', () => {
  const [first, second] = [section([column(heading())]), section([column(text())])];
  const doc = open(first, second);

  assert.deepEqual(laidOut(placeSection(doc, second, 1)), [[['logo']], [['text']], [['heading']], [['footer']]]);
  assert.equal(placeSection(doc, first, 2), doc);

  const copied = duplicateSection(doc, first.id);

  assert.deepEqual(laidOut(copied!.doc), [[['logo']], [['heading']], [['heading']], [['text']], [['footer']]]);
  assert.notEqual(sectionsOf(copied!.doc)[2]?.cols[0]?.parts[0]?.id, first.cols[0]?.parts[0]?.id);
  assert.deepEqual(laidOut(removeSection(doc, first.id)), [[['logo']], [['text']], [['footer']]]);

  const own = designDoc([first]);

  assert.equal(removeSection(own, sectionsOf(own).at(-1)!.id), own);
  assert.deepEqual(laidOut(removeSection(own, sectionsOf(own)[0]!.id)), [[['heading']], [['footer']]]);
  assert.deepEqual(laidOut(withHeader(removeSection(own, sectionsOf(own)[0]!.id))), [[['logo']], [['heading']], [['footer']]]);
});

test('the footer keeps its text, with the link to unsubscribe, also in a design', () => {
  const own = designDoc();
  const words = sectionsOf(own).at(-1)!.cols[0]!.parts[0]!;

  assert.equal(removePart(own, words.id), own);
  assert.equal(placePart(own, words, { at: 'section', index: 1 }), own);
  assert.equal(duplicatePart(own, words.id), undefined);
  assert.deepEqual(movesOf(own, { layer: 'part', section: sectionsOf(own).at(-1)!.id, part: words.id }), []);
});

test('a copy of a part stands right under it', () => {
  const a = heading();
  const doc = open(section([column(a, text())]));
  const copied = duplicatePart(doc, a.id);

  assert.deepEqual(laidOut(copied!.doc)[1], [['heading', 'heading', 'text']]);
  assert.equal(locate(copied!.doc, copied!.id)?.pi, 1);
});

test('fewer columns keep every part, and more columns start empty', () => {
  const home = section([column(heading()), column(text()), column(newPart('button'))]);
  const doc = setRatio(open(home), home.id, [2, 1, 1]);
  const one = setColumns(doc, home.id, 1);

  assert.deepEqual(laidOut(one)[1], [['heading', 'text', 'button']]);
  assert.deepEqual(laidOut(setColumns(one, home.id, 3))[1], [['heading', 'text', 'button'], [], []]);
  assert.deepEqual(shares(setColumns(doc, home.id, 2)), [100, 100]);
});

test('the line between two columns moves in twelfths and leaves each at least one', () => {
  assert.deepEqual(ratioWithLineAt([1, 1], 1, 0.34), [4, 8]);
  assert.deepEqual(ratioWithLineAt([1, 1], 1, 0.01), [1, 11]);
  assert.deepEqual(ratioWithLineAt([1, 1, 1], 2, 0.5), [4, 2, 6]);
  assert.deepEqual(ratioWithLineAt([1, 1, 1], 2, 0.99), [4, 7, 1]);
});

test('in an e-mail the header and the footer are the design’s and cannot be changed', () => {
  const doc = open(section([column(heading())]));
  const header = sectionsOf(doc)[0]!;
  const logo = header.cols[0]!.parts[0]!;

  assert.ok(logo.type === 'logo');
  assert.equal(removePart(doc, logo.id), doc);
  assert.equal(patchPart(doc, { ...logo, box: { pt: 40 } }), doc);
  assert.equal(removeSection(doc, header.id), doc);
  assert.equal(placePart(doc, text(), { at: 'in', section: header.id, column: 0, index: 0 }), doc);
  assert.equal(patchPage(doc, { ...PAGE, h1: 40 }), doc);
});

test('the widths of columns are whole shares of twelve hundred, as the server keeps them', () => {
  const home = section([column(heading()), column(text())]);
  const doc = open(home);

  assert.deepEqual(shares(setRatio(doc, home.id, [1, 2])), [400, 800]);
  assert.deepEqual(shares(setRatio(doc, home.id, ratioWithLineAt(shares(doc), 1, 0.25))), [300, 900]);
  assert.equal(setRatio(doc, home.id, [1, 2, 3]), doc);
});

test('an e-mail draws its look and keeps only its own sections, so another look changes nothing it says', () => {
  const body = [section([column(heading())])];
  const before = emailDoc(body);
  const after: Doc = { ...before, look: look({ page: { ...PAGE, h1: 40 }, header: null }) };

  assert.deepEqual(laidOut(before), [[['logo']], [['heading']], [['footer']]]);
  assert.deepEqual(laidOut(after), [[['heading']], [['footer']]]);
  assert.equal(after.content, before.content);
  assert.deepEqual(Object.keys(before.content).sort(), ['preheader', 'sections', 'subject']);
});

test('Save as design carries the look and the arrangement, and no words or pictures', () => {
  const body = [
    section([column(newPart('image', { src: 'a'.repeat(64), alt: 'Code', link: 'https://company.example', width: 80, radius: 8, crop: { of: 'b'.repeat(64), x: 0, y: 0, w: 500, h: 1000 } }))], { pt: 0 }),
    section([column(newPart('heading', { text: [run('Three lessons')], level: 1, color: '@accent' }), newPart('text', { text: [para(run('Hi '), run('Anna', { bold: true }))], size: 15 })), column(newPart('button', { label: 'Read more', link: 'https://company.example/a', radius: 12 }))], { bg: '@paper' }),
    section([column(newPart('consultant', { role: 'DevOps', skills: 'AWS', when: 'Now', label: 'Call me', link: 'https://company.example/k', hue: '@accent2' }), newPart('quote', { text: [run('Good!')], who: 'A customer' }))]),
  ];

  const doc = open(...body);
  const made = designFrom(setRatio(doc, body[1]!.id, [2, 1]));
  const parts = made.starter.flatMap((each) => each.cols.flatMap((col) => col.parts));
  const kept = (part: Part) => Object.fromEntries(Object.entries(part).filter(([key]) => key !== 'id'));

  assert.deepEqual(parts.map(kept), [
    { type: 'image', width: 80, align: 'center', radius: 8 },
    { type: 'heading', level: 1, color: '@accent' },
    { type: 'text', size: 15 },
    { type: 'button', align: 'left', radius: 12 },
    { type: 'consultant', hue: '@accent2' },
    { type: 'quote' },
  ]);
  assert.deepEqual(made.starter.map((each) => [sharesOf(each), each.bg, each.pt]), [[[100], undefined, 0], [[800, 400], '@paper', undefined], [[100], undefined, undefined]]);
  assert.equal(JSON.stringify(made).includes('Three lessons'), false);
  assert.equal(made.page, PAGE);
  assert.deepEqual(made.header?.cols[0]?.parts.map((part) => part.type), ['logo']);
});

test('every copy has ids of its own: a design made from an e-mail, a placed section, a duplicate', () => {
  const body = [section([column(heading())]), section([column(text())])];
  const doc = open(...body);
  const ids = (sections: readonly (Section | null | undefined)[]) => sections.flatMap((each) => (each ? [each.id, ...each.cols.flatMap((col) => [col.id, ...col.parts.map((part) => part.id)])] : []));
  const made = designFrom(doc);
  const all = [...ids(sectionsOf(doc)), ...ids([made.header, made.footer, ...made.starter]), ...ids([fresh(body[0]!)])];

  assert.equal(new Set(all).size, all.length);
  assert.ok(all.every((id) => /^[A-Za-z0-9_-]{1,64}$/.test(id)));
});

test('a design changes its own page, header, footer and arrangement', () => {
  const doc = designDoc([section([column(newPart('heading'))])]);
  const header = sectionsOf(doc)[0]!;
  const changed = patchPage(removeSection(doc, header.id), { ...PAGE, h1: 44 });

  assert.ok(changed.kind === 'design');
  assert.equal(changed.content.header, null);
  assert.equal(changed.content.page.h1, 44);
  assert.equal(changed.content.starter.length, 1);

  const logo = header.cols[0]!.parts[0]!;
  const aired = patchPart(doc, withBox(logo, { pt: 40 }));

  assert.ok(aired.kind === 'design' && aired.content.header?.cols[0]?.parts[0]?.type === 'logo');
  assert.deepEqual(aired.content.header.cols[0].parts[0].box, { pt: 40 });
});

test('without a pointer a part moves by a menu of places, in words', () => {
  const [a, b, c] = [heading(), text(), newPart('button')];
  const home = section([column(a, b), column(c)]);
  const doc = open(home);
  const moves = (id: string) => movesOf(doc, { layer: 'part', section: home.id, part: id });
  const go = (id: string, key: string) => laidOut(moves(id).find((move) => move.key === key)!.apply(doc));

  assert.deepEqual(moves(a.id).map((move) => move.words), [t('Down'), t('To the column on the right'), t('To a new column beside it'), t('To a section of its own above'), t('To a section of its own below')]);
  assert.deepEqual(moves(c.id).map((move) => move.key), ['left', 'above', 'below']);
  assert.deepEqual(go(a.id, 'down')[1], [['text', 'heading'], ['button']]);
  assert.deepEqual(go(b.id, 'up')[1], [['text', 'heading'], ['button']]);
  assert.deepEqual(go(a.id, 'right')[1], [['text'], ['button', 'heading']]);
  assert.deepEqual(go(a.id, 'beside')[1], [['text'], ['heading'], ['button']]);
  assert.deepEqual(go(c.id, 'below'), [[['logo']], [['heading', 'text']], [['button']], [['footer']]]);
  assert.deepEqual(go(c.id, 'above'), [[['logo']], [['button']], [['heading', 'text']], [['footer']]]);
});

test('a section moves up and down between the header and the footer', () => {
  const [first, second] = [section([column(heading())]), section([column(text())])];
  const doc = open(first, second);
  const moves = (id: string) => movesOf(doc, { layer: 'section', section: id });

  assert.deepEqual(moves(first.id).map((move) => move.words), [t('Down')]);
  assert.deepEqual(moves(second.id).map((move) => move.words), [t('Up')]);
  assert.deepEqual(laidOut(moves(first.id)[0]!.apply(doc)), [[['logo']], [['text']], [['heading']], [['footer']]]);
  assert.deepEqual(movesOf(doc, { layer: 'section', section: sectionsOf(doc)[0]!.id }), []);
});

test('the selection follows what is left when its part or section goes', () => {
  const a = heading();
  const home = section([column(a, text())]);
  const doc = open(home);
  const selected = { layer: 'part', section: home.id, part: a.id } as const;

  assert.deepEqual(settle(doc, selected), selected);
  assert.deepEqual(settle(removePart(doc, a.id), selected), { layer: 'section', section: home.id });
  assert.deepEqual(settle(removeSection(doc, home.id), selected), { layer: 'page' });
});

test('Undo and Redo step through the changes, and typing in one place is one step', () => {
  let history = begin('');

  for (const [at, word] of ['H', 'He', 'Hey'].entries()) history = record(history, word, 'type:a', 1000 + at * 200);

  history = record(history, 'Hey!', 'type:b', 1700);
  history = record(history, 'Hey!!', 'type:b', 5000);

  assert.deepEqual([history.past, history.present], [['', 'Hey', 'Hey!'], 'Hey!!']);

  const back = undo(undo(history));

  assert.deepEqual([back.present, back.future], ['Hey', ['Hey!', 'Hey!!']]);
  assert.equal(redo(back).present, 'Hey!');
  assert.deepEqual(record(back, 'Hello', undefined, 9000).future, []);
  assert.equal(undo(begin('x')).present, 'x');
});

test('a mail tells of a button or a film without a link, and not of one that does not show', () => {
  const link = 'https://company.example';
  const vain = (...parts: Part[]) => pressedInVain(emailDoc([section([column(...parts)])]));

  assert.equal(vain(newPart('button', { label: 'Book' })), true);
  assert.equal(vain(newPart('video', { src: 'a'.repeat(64) })), true);
  assert.equal(vain(newPart('button'), newPart('video'), newPart('button', { label: 'Book', link }), newPart('video', { src: 'a'.repeat(64), link })), false);
});
