import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useContext, useRef, useState } from 'react';
import { type Field, type Kind } from 'scope';
import { type JsonValue } from 'type-fest';
import { CodeEditor } from 'twenty-ui/components/code-editor';
import { JsonTree } from 'twenty-ui/components/data-display';
import { IconButton } from 'twenty-ui/components/input';
import { IconPencil } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { mayEdit, type Row } from '@/records/values';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

const HEIGHT = 300;

const StyledBox = styled.div`
  box-sizing: border-box;
  height: ${HEIGHT}px;
  overflow-y: auto;
  padding: ${themeCssVariables.spacing[1]};
  position: relative;
  width: 400px;
`;

const StyledPencil = styled.div`
  position: absolute;
  right: ${themeCssVariables.spacing[1]};
  top: ${themeCssVariables.spacing[1]};
`;

/** `undefined` for what cannot be read as JSON, so that it is not saved. */
const read = (text: string): { newValue?: unknown; skipPersist?: boolean } => {
  try {
    return { newValue: text.trim() === '' ? null : JSON.parse(text) };
  } catch {
    return { skipPersist: true };
  }
};

type DataInputProps = {
  kind: Kind;
  field: Field;
  row: Row | null | undefined;
};

/** Shows data as a tree, and as text once somebody wants to change it. */
const DataInput = ({ kind, field, row }: DataInputProps) => {
  const { t } = useLingui();
  const { copyToClipboard } = useCopyToClipboard();
  const { onEscape, onClickOutside, onTab, onShiftTab } = useContext(
    FieldInputEventContext,
  );
  const box = useRef<HTMLDivElement>(null);
  const value = row?.[field.name] ?? null;
  const [text, setText] = useState(() =>
    value === null ? '' : JSON.stringify(value, null, 2),
  );
  const [isOpen, setIsOpen] = useState(value === null);
  const out = (text: string) => {
    const { newValue, skipPersist } = read(text);

    return { newValue: { [field.name]: newValue }, skipPersist };
  };

  useRegisterInputEvents({
    focusId: useAvailableComponentInstanceIdOrThrow(
      RecordFieldComponentInstanceContext,
    ),
    inputRef: box,
    inputValue: text,
    onEscape: (text) => onEscape?.(out(text)),
    onTab: (text) => onTab?.(out(text)),
    onShiftTab: (text) => onShiftTab?.(out(text)),
    onClickOutside: (event, text) => onClickOutside?.({ ...out(text), event }),
  });

  return (
    <StyledBox ref={box}>
      {isOpen ? (
        <CodeEditor
          value={text}
          language="application/json"
          height={HEIGHT - 8}
          variant="borderless"
          transparentBackground
          options={{
            lineNumbers: 'off',
            folding: false,
            overviewRulerBorder: false,
            lineDecorationsWidth: 0,
          }}
          onChange={(text) => setText(text ?? '')}
        />
      ) : (
        <>
          {mayEdit(kind, field, row) && (
            <StyledPencil>
              <IconButton
                elevated
                size="sm"
                onClick={() => setIsOpen(true)}
                aria-label={t`Edit JSON`}
              >
                <IconPencil />
              </IconButton>
            </StyledPencil>
          )}
          <JsonTree
            value={value as JsonValue}
            emptyArrayLabel={t`Empty Array`}
            emptyObjectLabel={t`Empty Object`}
            emptyStringLabel={t`[empty string]`}
            arrowButtonCollapsedLabel={t`Expand`}
            arrowButtonExpandedLabel={t`Collapse`}
            onNodeValueClick={copyToClipboard}
          />
        </>
      )}
    </StyledBox>
  );
};

export default DataInput;
