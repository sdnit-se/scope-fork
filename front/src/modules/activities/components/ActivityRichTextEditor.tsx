import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { type Editor } from '@tiptap/core';
import { useAtomValue, useStore } from 'jotai';
import { useEffect, useRef, useState } from 'react';
import { type Id, sentence } from 'scope';
import { Key } from 'ts-key-enum';
import { tipTapDocumentToMarkdown } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { useDebouncedCallback } from 'use-debounce';

import {
  forget,
  plainOf,
  useWords,
  wordsOf,
  write,
} from '@/activities/words';
import { AdvancedTextEditor } from '@/advanced-text-editor/components/AdvancedTextEditor';
import { AdvancedTextEditorBlockHandle } from '@/advanced-text-editor/components/AdvancedTextEditorBlockHandle';
import { useAdvancedTextEditor } from '@/advanced-text-editor/hooks/useAdvancedTextEditor';
import { getStorableEditorDocument } from '@/advanced-text-editor/utils/getStorableEditorDocument';
import { serializeJsonContentAsAdvancedTextEditorDocument } from '@/advanced-text-editor/utils/serializeJsonContentAsAdvancedTextEditorDocument';
import { fileAddress, keepWithText, sendFile } from '@/file/files';
import { useMentionSearch } from '@/mention/hooks/useMentionSearch';
import { RICH_TEXT_FIELD_EDITOR_GLOBAL_HOTKEYS_CONFIG } from '@/object-record/record-field/ui/meta-types/input/constants/RichTextFieldEditorGlobalHotkeysConfig';
import { RICH_TEXT_FIELD_EDITOR_PROFILE } from '@/object-record/record-field/ui/meta-types/input/constants/RichTextFieldEditorProfile';
import { isTitleCellInEditModeComponentState } from '@/object-record/record-title-cell/states/isTitleCellInEditModeComponentState';
import { RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { getRecordFieldInputInstanceId } from '@/object-record/utils/getRecordFieldInputId';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { useRow } from '@/records/seen';
import { mayEdit, type Row } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';

const StyledEditor = styled.div`
  box-sizing: border-box;
  max-width: 100%;
  min-width: 0;
  position: relative;
  width: 100%;
`;

/** How long after a key the words may wait before the browser keeps them. */
const KEPT_AFTER = 250;

/** The text the way the editor keeps it, or as plain text with marks when nothing but that was written. */
const textOf = (one: { blocks?: string; body?: string } | Row) =>
  String(one.blocks || one.body || '');

type WritingProps = {
  kind: 'note' | 'task';
  row: Row;
  /** What Escape does where somebody has opened the text to write in it, so that the keyboard is there from the start. */
  onLeave?: () => void;
};

const Writing = ({ kind: name, row, onLeave }: WritingProps) => {
  const { id } = row;
  const store = useStore();
  const kinds = useAtomValue(kindsState);
  const kind = kindOf(kinds, name);
  const isReadOnly = !mayEdit(kind, fieldOf(kind, 'body'), row);
  const { enqueueToast } = useToast();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const { searchMentionRecords } = useMentionSearch();
  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  const { removeFocusItemFromFocusStackById } =
    useRemoveFocusItemFromFocusStackById();

  const state = useWords(id);
  const isUnsent = state !== undefined && !state.words.sent;
  const there = textOf(row);
  /** Counts the texts that somebody else has written, each of which is shown anew. */
  const [others, setOthers] = useState(0);
  /** What stood here last, and all that this page has written since the server last agreed with it. */
  const last = useRef(isUnsent ? textOf(state.words) : there);
  const written = useRef(new Set([last.current, there]));
  /** What the server had when what is typed next was begun. */
  const from = useRef(plainOf(row.body));

  const now = state?.words.id ?? id;
  useEffect(() => {
    if (now === id) return;
    enqueueToast({
      status: 'info',
      children: t`Somebody threw this away or changed it while you were writing. What you wrote is in a new one.`,
    });
    openRecordInSidePanel({ recordId: now, objectNameSingular: name });
    // It is said once, when the words have moved.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  const sorry = state?.sorry;
  useEffect(() => {
    if (sorry !== undefined) enqueueToast({ status: 'error', children: sorry });
  }, [sorry, enqueueToast]);

  const keep = useDebouncedCallback(
    (editor: Editor) => {
      const blocks = serializeJsonContentAsAdvancedTextEditorDocument(
        getStorableEditorDocument(editor),
      );
      if (blocks === last.current) return;
      // The words are safe without this, and a file that stays is only one too many in the list.
      keepWithText(last.current, blocks).catch(() => undefined);
      last.current = blocks;
      written.current.add(blocks);
      const words = wordsOf(id)?.words;
      write({
        from: from.current,
        ...words,
        id: words?.id ?? id,
        kind: name,
        body: tipTapDocumentToMarkdown(blocks),
        blocks,
        made: true,
      });
    },
    KEPT_AFTER,
    { maxWait: KEPT_AFTER },
  );
  useEffect(() => {
    if (there === last.current) {
      written.current = new Set([there]);
      from.current = plainOf(row.body);
    }
    if (written.current.has(there) || isUnsent) return;
    // What was typed in this very moment is on top of the text before that.
    keep.flush();
    if (wordsOf(id)?.words.sent === false) return;
    // Somebody else has written, and nothing that is typed here is in the way.
    last.current = there;
    written.current = new Set([there]);
    from.current = plainOf(row.body);
    forget(id);
    setOthers((n) => n + 1);
  }, [there, isUnsent, row, id, keep]);
  useEffect(() => {
    const flush = () => void keep.flush();
    document.addEventListener('visibilitychange', flush);

    return () => {
      document.removeEventListener('visibilitychange', flush);
      flush();
    };
  }, [keep]);
  // Whoever opens it again begins from what stands there then, which may be somebody else's.
  useEffect(() => () => forget(id), [id]);

  const isTitleOpen = () =>
    store.get(
      isTitleCellInEditModeComponentState.atomFamily({
        instanceId: getRecordFieldInputInstanceId({
          recordId: id,
          fieldName: kind?.label,
          prefix: RecordTitleCellContainerType.ShowPage,
        }),
      }),
    );

  const shown = useRef<Editor | null>(null);
  const upload = async (file: File) => {
    const into = shown.current;
    const url = fileAddress(await sendFile(file, id));
    if (into?.isDestroyed)
      enqueueToast({
        status: 'warning',
        children: t`${file.name} was still on its way when the text was closed. It is among the files, but not in the text.`,
      });

    return { url };
  };
  const uploadFailed = ({ error }: { error?: unknown }) =>
    enqueueToast({ status: 'error', children: sentence(error) });

  const editor = useAdvancedTextEditor(
    {
      profile: RICH_TEXT_FIELD_EDITOR_PROFILE,
      placeholder: t`Type '/' for commands, '@' for mentions`,
      readonly: isReadOnly,
      autofocus: onLeave ? 'end' : false,
      // The editor is built again too when the note goes to the trash and when it comes back, with what has been written since it was opened.
      defaultValue: last.current,
      onUpdate: keep,
      onFocus: (one) => {
        if (isTitleOpen()) {
          one.commands.blur();

          return;
        }
        pushFocusItemToFocusStack({
          component: {
            instanceId: id,
            type: FocusComponentType.ACTIVITY_RICH_TEXT_EDITOR,
          },
          focusId: id,
          globalHotkeysConfig: RICH_TEXT_FIELD_EDITOR_GLOBAL_HOTKEYS_CONFIG,
        });
      },
      onBlur: () => {
        keep.flush();
        if (!isTitleOpen()) removeFocusItemFromFocusStackById({ focusId: id });
      },
      onImageUpload: upload,
      onImageUploadError: uploadFailed,
      onFileUpload: upload,
      onFileUploadError: uploadFailed,
    },
    [id, isReadOnly, others],
  );

  useEffect(() => {
    shown.current = editor;
  }, [editor]);

  useHotkeysOnFocusedElement({
    keys: Key.Escape,
    callback: () => {
      editor?.commands.blur();
      onLeave?.();
    },
    focusId: id,
    dependencies: [editor, onLeave],
  });

  if (editor === null) return null;
  editor.extensionStorage['mention-suggestion'].searchMentionRecords =
    searchMentionRecords;

  return (
    <StyledEditor data-text-of={id}>
      <AdvancedTextEditor
        editor={editor}
        readonly={isReadOnly}
        minHeight={RICH_TEXT_FIELD_EDITOR_PROFILE.minHeight}
        variant={RICH_TEXT_FIELD_EDITOR_PROFILE.variant}
      />
      {!isReadOnly && <AdvancedTextEditorBlockHandle editor={editor} />}
    </StyledEditor>
  );
};

type ActivityRichTextEditorProps = {
  activityId: Id;
  activityObjectNameSingular: 'note' | 'task';
  onLeave?: () => void;
};

/** The whole text of a note or a task. It saves itself while somebody writes, and shows what a colleague writes meanwhile. */
export const ActivityRichTextEditor = ({
  activityId,
  activityObjectNameSingular,
  onLeave,
}: ActivityRichTextEditorProps) => {
  const { row, sorry } = useRow(activityObjectNameSingular, activityId, [
    'body',
    'blocks',
  ]);

  return row ? (
    <Writing
      key={activityId}
      kind={activityObjectNameSingular}
      row={row}
      onLeave={onLeave}
    />
  ) : (
    (sorry ?? null)
  );
};
