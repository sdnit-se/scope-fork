import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useContext, useRef, useState } from 'react';
import { type Kind } from 'scope';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';

import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { ForbiddenFieldDisplay } from '@/object-record/record-field/ui/meta-types/display/components/ForbiddenFieldDisplay';
import { useRecordTitleCell } from '@/object-record/record-title-cell/hooks/useRecordTitleCell';
import { isTitleCellInEditModeComponentState } from '@/object-record/record-title-cell/states/isTitleCellInEditModeComponentState';
import { type RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { getRecordFieldInputInstanceId } from '@/object-record/utils/getRecordFieldInputId';
import { useFieldHere } from '@/records/useFieldHere';
import { useInputSave } from '@/records/useSave';
import { isWritten, lookOf, nameOf, partsOf, type Row } from '@/records/values';
import { fieldOf } from '@/records/kinds';
import { TextInput } from '@/ui/input/components/TextInput';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { word } from '~/areas/word';

const StyledName = styled.div<{ isStill: boolean }>`
  align-items: center;
  border-radius: ${themeCssVariables.border.radius.md};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.primary};
  cursor: ${({ isStill }) => (isStill ? 'default' : 'pointer')};
  display: flex;
  height: 24px;
  justify-content: center;
  overflow: hidden;
  padding: 0 5px;
  &:hover {
    background: ${({ isStill }) =>
      isStill ? 'none' : themeCssVariables.background.transparent.light};
  }
`;

const StyledNobody = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
`;

const StyledBoxes = styled.div`
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  justify-content: inherit;
  width: 100%;

  > *:not(:only-child) {
    max-width: 50%;
  }
`;

type Size = 'xs' | 'sm' | 'md';

type BoxesProps = {
  kind: Kind;
  row: Row;
  /** The fields that the name is written in: one, or the first and the last name. */
  parts: string[];
  id: string;
  size?: Size;
  onLeave: () => void;
};

const Boxes = ({ kind, row, parts, id, size, onLeave }: BoxesProps) => {
  const save = useInputSave(kind.name, row.id);
  const box = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      parts.map((part) => [
        part,
        // One that is worked out until somebody writes it begins with what it is now.
        String(row[part] ?? (parts.length === 1 ? nameOf(kind, row) : '')),
      ]),
    ),
  );
  const [at, setAt] = useState(0);
  const inputs = () => box.current?.querySelectorAll('input') ?? [];
  const [was] = useState(values);
  const leave = (values: Record<string, string>) => {
    void save(
      Object.fromEntries(
        parts
          .filter((part) => values[part] !== was[part])
          .map((part) => [part, values[part].trim() || null]),
      ),
    );
    onLeave();
  };

  useRegisterInputEvents({
    focusId: id,
    inputRef: box,
    inputValue: values,
    onEnter: leave,
    onEscape: onLeave,
    onClickOutside: (_, values) => leave(values),
    onTab: (values) => {
      const next = inputs()[at + 1];
      if (next === undefined) leave(values);
      else next.focus();
    },
    onShiftTab: (values) => {
      const before = inputs()[at - 1];
      if (before === undefined) leave(values);
      else before.focus();
    },
  });

  return (
    <StyledBoxes ref={box}>
      {parts.map((part, position) => (
        <TextInput
          key={part}
          autoGrow
          autoComplete="off"
          inheritFontStyles
          ignorePasswordManagers
          autoFocus={position === 0}
          sizeVariant={size}
          placeholder={word(fieldOf(kind, part)?.words ?? '')}
          value={values[part]}
          onFocus={(event) => {
            event.target.select();
            setAt(position);
          }}
          onChange={(text) => setValues({ ...values, [part]: text })}
          onPaste={(event) => {
            const words = event.clipboardData
              .getData('text')
              .trim()
              .split(/\s+/);
            if (
              parts.length === 1 ||
              words.length === 1 ||
              Object.values(values).some((text) => text !== '')
            ) {
              return;
            }
            event.preventDefault();
            setValues({
              [parts[0]]: words[0],
              [parts[1]]: words.slice(1).join(' '),
            });
          }}
          onClick={(event) => {
            event.stopPropagation();
            event.preventDefault();
          }}
        />
      ))}
    </StyledBoxes>
  );
};

type RecordTitleCellProps = {
  loading?: boolean;
  sizeVariant?: Size;
  containerType: RecordTitleCellContainerType;
};

/** What a record is called, at the top of its page. A click changes it. */
export const RecordTitleCell = ({
  sizeVariant,
  containerType,
}: RecordTitleCellProps) => {
  const { fieldDefinition, isForbidden, isRecordFieldReadOnly } =
    useContext(FieldContext);
  const { kind, field, row } = useFieldHere();
  const { openRecordTitleCell, closeRecordTitleCell } = useRecordTitleCell();
  const id = getRecordFieldInputInstanceId({
    recordId: row?.id ?? '',
    fieldName: fieldDefinition.metadata.fieldName,
    prefix: containerType,
  });
  const isOpen = useAtomComponentStateValue(
    isTitleCellInEditModeComponentState,
    id,
  );

  if (isForbidden) return <ForbiddenFieldDisplay />;
  if (kind === undefined || field === undefined || !row) return null;

  const parts =
    lookOf(field).as === 'name'
      ? partsOf(field).slice(1)
      : [lookOf(field).through ?? field.name];
  const isStill = isRecordFieldReadOnly || !isWritten(kind, field);

  return isOpen && !isStill ? (
    <Boxes
      kind={kind}
      row={row}
      parts={parts}
      id={id}
      size={sizeVariant}
      onLeave={() => closeRecordTitleCell(id)}
    />
  ) : (
    <StyledName
      isStill={isStill}
      onClick={isStill ? undefined : () => openRecordTitleCell(id)}
    >
      {nameOf(kind, row).trim() === '' ? (
        <StyledNobody>{t`Untitled`}</StyledNobody>
      ) : (
        <OverflowingTextWithTooltip text={nameOf(kind, row)} />
      )}
    </StyledName>
  );
};
