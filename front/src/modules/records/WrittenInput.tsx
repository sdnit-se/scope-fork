import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useContext, useRef } from 'react';
import { type Field, type Kind } from 'scope';
import { type CoreObjectNameSingular } from 'twenty-shared/types';
import { IconButton } from 'twenty-ui/components/input';
import { IconLayoutSidebarLeftCollapse } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { ActivityRichTextEditor } from '@/activities/components/ActivityRichTextEditor';
import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { type Row } from '@/records/values';
import { useOpenRichTextInSidePanel } from '@/side-panel/hooks/useOpenRichTextInSidePanel';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';

const StyledBox = styled.div`
  align-items: flex-start;
  background-color: ${themeCssVariables.background.primary};
  box-sizing: border-box;
  display: flex;
  margin: 0 0 0 calc(-1 * ${themeCssVariables.spacing[5]});
  max-height: min(calc(60vh / var(--t-zoom, 1)), 500px);
  overflow: hidden;
  padding: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[2]}
    ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[12]};
  position: relative;
  width: 480px;
`;

const StyledText = styled.div`
  align-self: stretch;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
`;

type WrittenInputProps = {
  kind: Kind;
  field: Field;
  row: Row | null | undefined;
};

/** The text of a note or a task, in the editor that saves by itself. */
const WrittenInput = ({ kind, field, row }: WrittenInputProps) => {
  const { t } = useLingui();
  const { onEscape, onClickOutside } = useContext(FieldInputEventContext);
  const { openRichTextInSidePanel } = useOpenRichTextInSidePanel();
  const box = useRef<HTMLDivElement>(null);

  useRegisterInputEvents({
    focusId: useAvailableComponentInstanceIdOrThrow(
      RecordFieldComponentInstanceContext,
    ),
    inputRef: box,
    inputValue: null,
    onClickOutside: (event) => onClickOutside?.({ event, skipPersist: true }),
    onEscape: () => onEscape?.({ skipPersist: true }),
  });

  return (
    row && (
      <StyledBox ref={box}>
        <StyledText>
          <ActivityRichTextEditor
            activityId={row.id}
            activityObjectNameSingular={
              kind.name as
                CoreObjectNameSingular.Note | CoreObjectNameSingular.Task
            }
            onLeave={() => onEscape?.({ skipPersist: true })}
          />
        </StyledText>
        <IconButton
          elevated
          size="sm"
          onClick={() => {
            onEscape?.({ skipPersist: true });
            openRichTextInSidePanel(row.id, kind.name, field.name);
          }}
          aria-label={t`Open in side panel`}
        >
          <IconLayoutSidebarLeftCollapse />
        </IconButton>
      </StyledBox>
    )
  );
};

export default WrittenInput;
