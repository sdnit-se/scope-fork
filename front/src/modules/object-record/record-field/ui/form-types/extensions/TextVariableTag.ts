import { VariableTag } from '@/advanced-text-editor/extensions/variable-tag/VariableTag';
import { TextEditorVariableChip } from '@/object-record/record-field/ui/form-types/components/TextEditorVariableChip';
import { ReactNodeViewRenderer } from '@tiptap/react';

export const TextVariableTag = VariableTag.extend({
  addNodeView() {
    return ReactNodeViewRenderer(TextEditorVariableChip);
  },
});
