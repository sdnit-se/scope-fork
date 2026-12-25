import { useLingui } from '@lingui/react/macro';
import { type Content } from '@tiptap/core';

import { AdvancedTextEditor } from '@/advanced-text-editor/components/AdvancedTextEditor';
import { useAdvancedTextEditor } from '@/advanced-text-editor/hooks/useAdvancedTextEditor';
import { type AdvancedTextEditorProfile } from '@/advanced-text-editor/types/AdvancedTextEditorProfile';
import { buildRecordRichTextExtensions } from '@/advanced-text-editor/utils/buildRecordRichTextExtensions';
import { getStorableEditorDocument } from '@/advanced-text-editor/utils/getStorableEditorDocument';
import { parseLegacyMarkdownDocument } from '@/advanced-text-editor/utils/parseLegacyMarkdownDocument';

const PROFILE = {
  chrome: 'document',
  variant: 'widget',
  minHeight: 0,
  enableFullScreen: false,
  parseLegacyDocument: parseLegacyMarkdownDocument,
  buildExtensions: buildRecordRichTextExtensions,
} satisfies AdvancedTextEditorProfile;

type TextProps = {
  id: string;
  body: unknown;
  /** Given while somebody arranges the page: what is written there. */
  onWrite?: (body: unknown) => void;
};

/** Text that people write on a page with the same editor as a note. */
export const Text = ({ id, body, onWrite }: TextProps) => {
  const { t } = useLingui();
  const readonly = onWrite === undefined;
  const editor = useAdvancedTextEditor(
    {
      profile: PROFILE,
      placeholder: readonly
        ? undefined
        : t`Enter text or type '/' for commands`,
      readonly,
      defaultValue: undefined,
      // What the editor wrote, as it wrote it. As a text it would be taken for Markdown unless it has the mark of a note.
      content: body as Content | undefined,
      onUpdate: (now) => onWrite?.(getStorableEditorDocument(now)),
    },
    // What is read is shown anew when it has changed. What is being written stays as it is.
    [id, readonly, readonly && JSON.stringify(body)],
  );

  return (
    editor && (
      <AdvancedTextEditor
        editor={editor}
        readonly={readonly}
        minHeight={0}
        variant="widget"
      />
    )
  );
};
