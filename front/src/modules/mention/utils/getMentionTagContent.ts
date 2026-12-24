import type { JSONContent } from '@tiptap/react';

export const getMentionTagContent = ({
  recordId,
  objectNameSingular,
  label,
  imageUrl,
  isConversationTarget = false,
  shouldAddAsParticipant = false,
}: {
  recordId: string;
  objectNameSingular: string;
  label: string;
  imageUrl?: string | null;
  isConversationTarget?: boolean;
  shouldAddAsParticipant?: boolean;
}): JSONContent[] => [
  {
    type: 'mentionTag',
    attrs: {
      recordId,
      objectNameSingular,
      label,
      imageUrl: imageUrl ?? '',
      isConversationTarget,
      shouldAddAsParticipant,
    },
  },
  { type: 'text', text: ' ' },
];
