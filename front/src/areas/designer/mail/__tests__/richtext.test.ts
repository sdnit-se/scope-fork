import assert from 'node:assert/strict';

import { t } from '../../lib/text.ts';
import { readPasted, readPastedText } from '../richdom.ts';
import { item, para, run } from './examples.ts';
import { type Inline, PLAIN, bodyText, changeField, lengthOf, lineText, linkAddress, linkAround, marksIn, plainText, replace, replaceWithBlocks, setLink, split, toggleList, toggleMark, typedAddress, wordsOf } from '../richtext.ts';

test('each place holds its text its own way, and nothing written is nothing kept', () => {
  const heading = lineText([run('Ten '), run('lessons', { italic: true })]);

  assert.deepEqual(heading.rich, [para(run('Ten '), run('lessons', { italic: true }))]);
  assert.deepEqual(heading.keep(heading.rich), [run('Ten '), run('lessons', { italic: true })]);
  assert.deepEqual(bodyText([para(run('One')), item(run('Two'))]).rich, [para(run('One')), item(run('Two'))]);
  assert.deepEqual(bodyText(undefined).keep([para()]), []);
  assert.equal(plainText('Read on').keep(plainText('Read on').rich), 'Read on');
  assert.deepEqual(plainText(null).rich, [para()]);
});

test('runs with the same formatting are one run, and white space is a space', () => {
  assert.deepEqual(lineText([run('Hi '), run(''), run('there,\nAnna'), run('!', { bold: true })]).rich, [para(run('Hi there, Anna'), run('!', { bold: true }))]);
});

test('bold and italic go on and come off', () => {
  const text = [para(run('start small'))];
  const bold = toggleMark(text, 0, 5, 'bold');

  assert.deepEqual(bold, [para(run('start', { bold: true }), run(' small'))]);
  assert.deepEqual(marksIn(bold, 0, 5), { bold: true, italic: false, link: null });
  assert.deepEqual(toggleMark(bold, 0, 5, 'bold'), text);
  assert.deepEqual(toggleMark(bold, 2, 11, 'italic'), [para(run('st', { bold: true }), run('art', { bold: true, italic: true }), run(' small', { italic: true }))]);
});

test('a link is found whole from anywhere in it, changed and removed', () => {
  const linked = setLink([para(run('See whole article today'))], 4, 17, 'https://company.example/a');

  assert.deepEqual(linked, [para(run('See '), run('whole article', { link: 'https://company.example/a' }), run(' today'))]);

  for (const at of [4, 9, 17]) assert.deepEqual(linkAround(linked, at), { start: 4, end: 17, url: 'https://company.example/a' }, `at ${at}`);

  assert.equal(linkAround(linked, 2), undefined);
  assert.deepEqual(setLink(linked, 4, 17, 'https://company.example/b'), [para(run('See '), run('whole article', { link: 'https://company.example/b' }), run(' today'))]);
  assert.deepEqual(setLink(linked, 4, 17, null), [para(run('See whole article today'))]);
});

test('an address typed without a scheme gets https, and one that is no address is refused', () => {
  assert.equal(typedAddress('company.example/book'), 'https://company.example/book');
  assert.equal(typedAddress('mailto:hello@company.example'), 'mailto:hello@company.example');
  assert.equal(typedAddress('javascript:alert(1)'), 'https://javascript:alert(1)');
  assert.equal(typedAddress('two words'), null);
  // Else it would lead to the website of that company, and nobody would see it before a customer did.
  assert.equal(typedAddress(' hello@company.example'), 'mailto:hello@company.example');
  assert.equal(typedAddress('map.example/@59.3,18.0'), 'https://map.example/@59.3,18.0');
});

test('Enter starts a new paragraph, and a new list item in a list', () => {
  const cut = split([para(run('Hey Anna'))], 3, 3);

  assert.deepEqual(cut.rich, [para(run('Hey')), para(run(' Anna'))]);
  assert.equal(cut.caret, 4);

  const next = split([item(run('One'))], 3, 3);

  assert.deepEqual(next.rich, [item(run('One')), item()]);
  assert.deepEqual(split(next.rich, next.caret, next.caret).rich, [item(run('One')), para()]);
});

test('the list button turns the paragraphs it touches into a list and back', () => {
  const text = [para(run('One')), para(run('Two')), para(run('Ten'))];
  const list = toggleList(text, 1, 5);

  assert.deepEqual(list, [item(run('One')), item(run('Two')), para(run('Ten'))]);
  assert.deepEqual(toggleList(list, 1, 5), text);
  assert.deepEqual(toggleList(list, 9, 9), [item(run('One')), item(run('Two')), item(run('Ten'))]);
});

test('an emoji takes two places, as the page counts it, so what is done after it lands after it', () => {
  const text = [para(run('😀abc'))];

  assert.equal(lengthOf(text), 5);
  assert.deepEqual(replace(text, 2, 2, [run('X')]), [para(run('😀Xabc'))]);
  assert.deepEqual(toggleMark(text, 2, 3, 'bold'), [para(run('😀'), run('a', { bold: true }), run('bc'))]);
  assert.deepEqual(split(text, 2, 2).rich, [para(run('😀')), para(run('abc'))]);
});

test('a field is one place in the text and keeps its fallback', () => {
  const field = (fallback: string): Inline => ({ t: 'field', field: 'firstName', fallback, marks: PLAIN });
  const text = replace([para(run('Hey ,'))], 4, 4, [field('there')]);

  assert.equal(lengthOf(text), 6);
  assert.deepEqual(text, [para(run('Hey '), field('there'), run(','))]);
  assert.equal(wordsOf(text), `Hey ${t('First name')},`);
  assert.deepEqual(changeField(text, 4, 'you'), [para(run('Hey '), field('you'), run(','))]);
  assert.deepEqual(changeField(text, 4, undefined), [para(run('Hey ,'))]);
});

test('the words of a text are its letters, a block and a line break on a line each', () => {
  assert.equal(wordsOf([para(run('See '), run('article', { link: 'https://company.example/a' }), run(' now'), { t: 'break' }, run('today')), item(run('One'))]), 'See article now\ntoday\nOne');
});

test('an address is one the server takes: a scheme, nothing that ends an attribute, and fields written whole', () => {
  for (const address of ['https://company.example/a', 'mailto:hello@company.example', 'https://company.example/?f={{company}}', '{{bookingLink}}', '{{bookingLink|https://company.example/book}}', 'https://company.example/?n={{firstName|hi you}}']) assert.equal(linkAddress(address), address);

  for (const address of ['company.example', 'https://', 'https://a b', 'https://a"b', 'javascript:alert(1)', 'https://company.example/{{company', '{{firstName}}', '{{bookingLink|not an address}}']) assert.equal(linkAddress(address), null, address);

  assert.equal(typedAddress('example.com/book'), 'https://example.com/book');
  assert.equal(typedAddress('{{bookingLink}}'), '{{bookingLink}}');
});

test('a pasted list keeps its first bullet in an empty text, and joins the block it is pasted into', () => {
  const list = [item(run('One')), item(run('Two'))];

  assert.deepEqual(replaceWithBlocks([para()], 0, 0, [item(run('One'))]), [item(run('One'))]);
  assert.deepEqual(replaceWithBlocks([para(run('Hey')), para()], 4, 4, list), [para(run('Hey')), ...list]);
  assert.deepEqual(replaceWithBlocks([item(run('Hey'))], 0, 3, [para(run('Now'))]), [item(run('Now'))]);
  assert.deepEqual(replaceWithBlocks([para(run('Hey '))], 4, 4, list), [para(run('Hey One')), item(run('Two'))]);
});

test('lines pasted where one line is written are joined by a space, not run together', () => {
  assert.deepEqual(readPastedText('Hello\nworld', 'line').map((block) => block.inline.map((one) => (one.t === 'text' ? one.text : one.t)).join('')), ['Hello world']);
});

test('an empty line of another mail program is the room between two paragraphs, and a line break in one stays', () => {
  assert.deepEqual(readPasted('<div>Hello</div><div><br></div><div>One<br>two<br></div><br><p>Bye</p>', 'blocks'), [para(run('Hello')), para(run('One'), { t: 'break' }, run('two')), para(run('Bye'))]);
  assert.deepEqual(readPasted('<p>Hello</p>\n<p><br>\n</p>\n<p>Bye</p>', 'blocks'), [para(run('Hello')), para(run('Bye'))]);
  // Somebody has marked a line with its end.
  for (const [html, before] of [['Two<br>', []], ['<p>Hello</p><p>Two<br></p>', [para(run('Hello'))]]] as const) assert.deepEqual(readPasted(html, 'blocks'), [...before, para(run('Two'), { t: 'break' })]);
});

test('what is pasted where no word can be bold or a link is neither, since nobody could take that away there', () => {
  assert.deepEqual(readPasted('<h1><a href="https://company.example"><b>Our</b> <i>news</i></a></h1>', 'line'), [para(run('Our '), run('news', { italic: true }))]);
});
