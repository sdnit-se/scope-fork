import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { themeCssVariables } from 'twenty-ui/theme';

import { About } from '@/activities/About';
import { plain } from '@/activities/plain';
import { type Row } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';

const StyledCard = styled.div`
  align-items: flex-start;
  background: ${themeCssVariables.background.secondary};
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.md};
  display: flex;
  flex-direction: column;
  height: 300px;
  justify-content: space-between;
  min-width: 0;
`;

const StyledNote = styled.div`
  align-items: flex-start;
  align-self: stretch;
  box-sizing: border-box;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  height: calc(100% - 45px);
  justify-content: start;
  padding: ${themeCssVariables.spacing[4]};
`;

const StyledTitle = styled.div`
  color: ${themeCssVariables.font.color.primary};
  font-weight: ${themeCssVariables.font.weight.medium};
`;

const StyledText = styled.div`
  align-self: stretch;
  color: ${themeCssVariables.font.color.secondary};
  overflow-wrap: anywhere;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: pre-line;
`;

const StyledFooter = styled.div`
  align-items: center;
  align-self: stretch;
  border-top: 1px solid ${themeCssVariables.border.color.light};
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  justify-content: center;
  padding: ${themeCssVariables.spacing[2]};
`;

export const NoteTile = ({ note }: { note: Row }) => {
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();

  return (
    <StyledCard>
      <StyledNote
        onClick={() =>
          openRecordInSidePanel({
            recordId: note.id,
            objectNameSingular: 'note',
          })
        }
      >
        <StyledTitle>{(note.title as string | null) ?? t`Note`}</StyledTitle>
        <StyledText>{plain(note.body as string | null).join('\n')}</StyledText>
      </StyledNote>
      <StyledFooter>
        <About kind="note" item={note} />
      </StyledFooter>
    </StyledCard>
  );
};
