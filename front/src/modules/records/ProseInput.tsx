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
import { DraftContext } from '@/records/useSave';
import { isWrittenApart, type Row } from '@/records/values';
import { useOpenRichTextInSidePanel } from '@/side-panel/hooks/useOpenRichTextInSidePanel';
import { FieldInputContainer } from '@/ui/field/input/components/FieldInputContainer';
import { TextAreaInput } from '@/ui/field/input/components/TextAreaInput';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { word } from '~/areas/word';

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

type ProseInputProps = {
  kind: Kind;
  field: Field;
  row: Row | null | undefined;
  typed?: string;
};

/** The text of a note or a task, in the editor that saves by itself. */
const Written = ({ kind, field, row }: ProseInputProps) => {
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

type PlainProps = ProseInputProps & {
  /** Whether Enter begins a new line. Else it saves. */
  hasLines: boolean;
};

const Plain = ({ field, row, typed, hasLines }: PlainProps) => {
  const events = useContext(FieldInputEventContext);
  const out = (text: string) => ({
    newValue: { [field.name]: text.trim() === '' ? null : text },
  });

  return (
    <FieldInputContainer>
      <TextAreaInput
        instanceId={useAvailableComponentInstanceIdOrThrow(
          RecordFieldComponentInstanceContext,
        )}
        autoFocus
        placeholder={word(field.words)}
        value={typed ?? String(row?.[field.name] ?? '')}
        onEnter={hasLines ? undefined : (text) => events.onEnter?.(out(text))}
        onEscape={(text) => events.onEscape?.(out(text))}
        onTab={(text) => events.onTab?.(out(text))}
        onShiftTab={(text) => events.onShiftTab?.(out(text))}
        onClickOutside={(event, text) =>
          events.onClickOutside?.({ ...out(text), event })
        }
      />
    </FieldInputContainer>
  );
};

/** Edits long text. The text of a note or a task that is not made yet has nowhere to save itself, so it is plain until then. */
const ProseInput = (props: ProseInputProps) => {
  const isDraft = useContext(DraftContext) !== undefined;
  const isApart = isWrittenApart(props.kind, props.field);

  return isApart && !isDraft ? (
    <Written {...props} />
  ) : (
    <Plain {...props} hasLines={isApart} />
  );
};

export default ProseInput;
