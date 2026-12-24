import { Face } from '@/file/components/Face';
import { Autocomplete } from 'twenty-ui/primitives/input';

import { type EmailRecipientSuggestion } from '@/activities/emails/recipients/types/EmailRecipientSuggestion';

type EmailRecipientSuggestionMenuItemProps = {
  suggestion: EmailRecipientSuggestion;
  onPick: (suggestion: EmailRecipientSuggestion) => void;
};

export const EmailRecipientSuggestionMenuItem = ({
  suggestion,
  onPick,
}: EmailRecipientSuggestionMenuItemProps) => (
  <Autocomplete.Item
    value={suggestion.suggestionId}
    onClick={() => onPick(suggestion)}
    description={suggestion.secondaryText}
    startIcon={
      <Face
        name={suggestion.label}
        colorSeed={suggestion.avatarColorSeed}
        size="md"
        shape="circle"
      />
    }
  >
    {suggestion.label}
  </Autocomplete.Item>
);
