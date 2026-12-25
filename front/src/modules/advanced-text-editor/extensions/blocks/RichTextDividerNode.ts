import { DividerNode } from '@/advanced-text-editor/extensions/blocks/DividerNode';

export const RichTextDividerNode = DividerNode.extend({
  addAttributes: () => ({}),
  // Also the one that a line of dashes in a plain text has become.
  parseHTML: () => [{ tag: 'hr' }],
});
