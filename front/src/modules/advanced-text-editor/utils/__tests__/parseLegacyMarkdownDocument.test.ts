import { Editor } from '@tiptap/core';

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
    html: editor.getHTML(),
    text: editor.getText({ blockSeparator: '\n' }),
  };
};

it('opens a note that was typed as plain text with every line and word of it', () => {
  const typed = [
    'Called Kim Lund <kim@boats.example>',
    'Wants an answer <on Friday>',
    '<the whole crew>',
    'comes along, < 5 people & > 2 boats',
    'Tel 555 01',
  ].join('\n');

  expect(opened(typed).text).toBe(typed.replace(/<(kim@\S+)>/, '$1'));
});

it('still reads the marks that a text is kept with', () => {
  const { html } = opened('**bold** and <u>under</u>\n\n- one\n- two');

  expect(html).toContain('<strong>bold</strong> and <u>under</u>');
  expect(html.match(/<li/g)).toHaveLength(2);
});
