import { Editor } from '@tiptap/core';
import { tipTapDocumentToMarkdown } from 'twenty-shared/utils';

import { buildAdvancedTextEditorExtensions } from '@/advanced-text-editor/utils/buildAdvancedTextEditorExtensions';
import { RICH_TEXT_FIELD_EDITOR_PROFILE } from '@/object-record/record-field/ui/meta-types/input/constants/RichTextFieldEditorProfile';

const PROFILE = RICH_TEXT_FIELD_EDITOR_PROFILE;

const opened = (typed: string) => {
  const editor = new Editor({
    extensions: buildAdvancedTextEditorExtensions({
      profile: PROFILE,
      context: {},
      placeholder: undefined,
      readonly: false,
    }),
    content: PROFILE.parseLegacyDocument(typed),
  });

  return {
    json: editor.getJSON(),
    html: editor.getHTML(),
    text: editor.getText({ blockSeparator: '\n' }),
  };
};

it('opens a note that was typed as plain text with every line and word of it', () => {
  const typed = [
    'Called Kim Lund <kim@boats.example>',
    'Wants an answer <on Friday>',
    '<the whole crew>',
    'Ring Kim <i morgon> om <a friend of Kim>',
    'comes along, < 5 people & > 2 boats',
    'Tel 555 01',
  ].join('\n');

  expect(opened(typed).text).toBe(typed.replace(/<(kim@\S+)>/, '$1'));
});

it.each([
  // Three dashes and more are a line across the text, as they are after an empty line.
  ['Ring Kim\nom båten\n----\nSven', '<p>Ring Kim<br>om båten</p><hr><p>Sven</p>'],
  ['Ring Kim\n\n---\n\nSven', '<p>Ring Kim</p><hr><p>Sven</p>'],
  ['Ring Kim\nom båten\n====\nSven', '<p>Ring Kim<br>om båten<br>====<br>Sven</p>'],
  ['Hälsningar\n--\nSven', '<p>Hälsningar<br>--<br>Sven</p>'],
])('makes no heading of lines with a line of dashes under them: %j', (typed, shown) => {
  expect(opened(typed).html.replace(/ (class|data)[^=]*="[^"]*"/g, '')).toBe(shown);
});

it('opens what the editor has written as it was, when only its plain text is left', () => {
  const words = (text: string) => [{ type: 'text', text }];
  const line = (text: string) => ({ type: 'paragraph', content: words(text) });
  const content = [
    { type: 'heading', attrs: { level: 2 }, content: words('Mötet') },
    line('Om båten'),
    { type: 'divider' },
    line('--- så här'),
    {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [line('Ring Kim')] }],
    },
    { type: 'divider' },
    line('Mejla Bo'),
  ];
  const { json } = opened(tipTapDocumentToMarkdown({ type: 'doc', content }));

  expect(json.content).toMatchObject(content);
});

it('still reads the marks that a text is kept with', () => {
  const { html } = opened('**bold** and <u>under</u>\n\n- one\n- two');

  expect(html).toContain('<strong>bold</strong> and <u>under</u>');
  expect(html.match(/<li/g)).toHaveLength(2);
});
