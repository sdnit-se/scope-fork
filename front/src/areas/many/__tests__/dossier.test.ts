import { type Field, type Kind } from 'scope';

import { calledOf, type Part, plain, readable, saidIn } from '~/areas/many/dossier';

const field = (name: string, type: Field['type'], more: Partial<Field> = {}) =>
  ({ name, words: name, type, ...more }) as Field;
const note = {
  name: 'note',
  words: 'Notes',
  label: 'title',
  fields: [
    field('id', 'id'),
    field('title', 'text'),
    field('body', 'prose'),
    field('blocks', 'prose'),
    field('sort', 'choice', { choices: [{ is: 'call', words: 'Call' }] }),
    field('seller', 'link'),
    field('fee', 'money'),
  ],
} as unknown as Kind;
const row = {
  id: '1',
  title: null,
  body: '<b>Ring & fråga</b>',
  blocks: '[{"type":"paragraph"}]',
  sort: 'call',
  seller: { id: '2', name: 'Sven' },
  fee: { amount: 5, currency: 'SEK' },
  made_at: '2026-03-04T05:06:07Z',
};

it('says what a record holds in words, without what is empty or only for the editor', () => {
  expect(saidIn(note, row)).toEqual([
    { words: 'body', text: '<b>Ring & fråga</b>' },
    { words: 'sort', text: 'Call' },
    { words: 'seller', text: 'Sven' },
    { words: 'fee', text: '5 SEK' },
  ]);
  expect(plain(field('said', 'data'), { name: 'Åsa' })).toBe(
    '{\n  "name": "Åsa"\n}',
  );
});

it('gives the person the confidential text about them too, once somebody has opened it', () => {
  const opened = { ...row, opened: 'Bad <reference>' };

  expect(saidIn(note, opened).at(-1)).toMatchObject({ text: 'Bad <reference>' });
  expect(readable('Åsa', [{ kind: 'note', ends: 'goes', rows: [opened] } as Part], [note])).toContain('Bad &#60;reference&#62;');
});

it('calls a record without a name by the day that it was made', () => {
  expect(calledOf(note, row)).toBe('2026-03-04');
  expect(calledOf(note, { ...row, title: 'Hej' })).toBe('Hej');
});

it('calls a link by what it leads to beside the person', () => {
  const listed = {
    name: 'listed',
    label: 'id',
    fields: [
      field('id', 'id', { common: true }),
      field('person', 'link', { links: 'person' }),
      field('list', 'link', { links: 'list' }),
    ],
  } as unknown as Kind;

  expect(
    calledOf(listed, {
      id: '1',
      person: { id: '2', name: 'Åsa' },
      list: { id: '3', name: 'Nyhetsbrev' },
    }),
  ).toBe('Nyhetsbrev');
});

it('writes a page where what somebody wrote is only text', () => {
  const page = readable('Åsa <Berg>', [{ kind: 'note', ends: 'goes', rows: [row] } as Part], [note]);

  expect(page).toContain('<h1>Åsa &#60;Berg&#62;</h1>');
  expect(page).toContain('&#60;b&#62;Ring &#38; fråga&#60;/b&#62;');
  expect(page).not.toContain('<b>');
});
