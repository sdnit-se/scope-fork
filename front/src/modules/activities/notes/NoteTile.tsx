import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Linked } from 'scope';
import { LightButton } from 'twenty-ui/components/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { About } from '@/activities/About';
import { headOf, plain } from '@/activities/plain';
import { formatDateISOStringToCustomUnicodeFormat } from '@/localization/utils/formatDateISOStringToCustomUnicodeFormat';
import { useDateTimeFormat } from '@/localization/hooks/useDateTimeFormat';
import { useDates } from '@/localization/hooks/useDates';
import { fieldOf, useKind } from '@/records/kinds';
import { wordOf } from '@/records/Shown';
import { type Row } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';

const StyledCard = styled.div`
  background: ${themeCssVariables.background.secondary};
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.md};
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  min-width: 0;
  padding: ${themeCssVariables.spacing[3]};
`;

const StyledWhen = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
`;

const StyledTitle = styled.div`
  color: ${themeCssVariables.font.color.primary};
  font-weight: ${themeCssVariables.font.weight.medium};
  overflow-wrap: anywhere;
`;

const StyledText = styled.div`
  color: ${themeCssVariables.font.color.primary};
  line-height: 1.5;
  max-width: 80ch;
  overflow-wrap: anywhere;
  white-space: pre-line;
`;

/** A call takes a few lines. What is longer than this is mostly a mail with all that it answers. */
const LINES = 20;
const LETTERS = 2000;

/** A note as one reads it before a call: when it was, who wrote it, what it was, and what it says. */
export const NoteTile = ({ note }: { note: Row }) => {
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const { timeZone } = useDateTimeFormat();
  const localeCatalog = useDates();
  const sort = fieldOf(useKind('note'), 'sort')?.choices?.find(
    ({ is }) => is === note.sort,
  );
  const [isWhole, setIsWhole] = useState(false);

  const at = note.at as string | null;
  const isThisYear =
    at?.slice(0, 4) === new Date().toISOString().slice(0, 4);
  const day =
    at &&
    formatDateISOStringToCustomUnicodeFormat({
      date: at,
      timeZone,
      dateFormat: isThisYear ? 'd MMM' : 'd MMM yyyy',
      localeCatalog,
    });
  const who =
    (note.origin_owner as string | null) ??
    (note.made_by as Linked | null)?.name;
  const body = note.body as string | null;
  const lines = plain(body);
  const isLong =
    lines.length > LINES || lines.join('\n').length > LETTERS;
  const text =
    isLong && !isWhole
      ? `${lines.slice(0, LINES).join('\n').slice(0, LETTERS)} …`
      : lines.join('\n');

  return (
    <StyledCard
      onClick={() => {
        // Whoever marks some words wants those, and not the note.
        if (window.getSelection()?.isCollapsed === false) return;
        openRecordInSidePanel({
          recordId: note.id,
          objectNameSingular: 'note',
        });
      }}
    >
      <StyledWhen>
        {[day, who, wordOf(sort ?? { is: 'note', words: 'Note' })]
          .filter(Boolean)
          .join(' · ')}
      </StyledWhen>
      {headOf(body).map((line) => (
        <StyledWhen key={line}>{line}</StyledWhen>
      ))}
      {note.went === 'unsure' && (
        <StyledWhen>{t`Outcome unknown`}</StyledWhen>
      )}
      {Boolean(note.heading) && <StyledTitle>{String(note.title)}</StyledTitle>}
      {text !== '' && <StyledText>{text}</StyledText>}
      {isLong && !isWhole && (
        <div>
          <LightButton
            onClick={(event) => {
              event.stopPropagation();
              setIsWhole(true);
            }}
          >{t`Show all of it`}</LightButton>
        </div>
      )}
      <div onClick={(event) => event.stopPropagation()}>
        <About kind="note" item={note} />
      </div>
    </StyledCard>
  );
};
