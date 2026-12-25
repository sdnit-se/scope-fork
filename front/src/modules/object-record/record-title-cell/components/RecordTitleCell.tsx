import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useContext, useEffect, useRef, useState } from 'react';
import { type Kind } from 'scope';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';

import { writeOnIn } from '@/activities/writeOnIn';
import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { useRecordTitleCell } from '@/object-record/record-title-cell/hooks/useRecordTitleCell';
import { isTitleCellInEditModeComponentState } from '@/object-record/record-title-cell/states/isTitleCellInEditModeComponentState';
import { type RecordTitleCellContainerType } from '@/object-record/record-title-cell/types/RecordTitleCellContainerType';
import { getRecordFieldInputInstanceId } from '@/object-record/utils/getRecordFieldInputId';
import { goOn } from '@/records/goOn';
import { fieldOf } from '@/records/kinds';
import { useFieldHere } from '@/records/useFieldHere';
import { useInputSave } from '@/records/useSave';
import { isWritten, isWrittenApart, lookOf, nameOf, partsOf, type Row } from '@/records/values';
import { TextInput } from '@/ui/input/components/TextInput';
import { useRegisterInputEvents } from '@/ui/input/hooks/useRegisterInputEvents';
import { useAtomComponentStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomComponentStateValue';
import { useUnsent } from '~/areas/unsent';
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

const titleOf = (record: string) => `title of ${record}`;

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
  // What was typed is there again after the page has been loaded anew, or closed by mistake.
  const [left, keep] = useUnsent(titleOf(row.id));
  const [was] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      parts.map((part) => [
        part,
        // One that is worked out until somebody writes it begins with what it is now.
        String(row[part] ?? (parts.length === 1 ? nameOf(kind, row) : '')),
      ]),
    ),
  );
  const [values, setValues] = useState<Record<string, string>>(() =>
    left ? JSON.parse(left) : was,
  );
  const [at, setAt] = useState(0);
  const inputs = () => box.current?.querySelectorAll('input') ?? [];
  const change = (next: Record<string, string>) => {
    setValues(next);
    keep(JSON.stringify(next));
  };
  /** A whole name in the first box is a first and a last name, unless somebody has been at the second and left it empty. */
  const split = (text: string) => {
    const [first, ...rest] = text.trim().split(/\s+/);

    return { [parts[0]]: first, [parts[1]]: rest.join(' ') };
  };
  const isNew = Object.values(was).every((text) => text === '');
  const leave = (typed: Record<string, string>) => {
    const isWhole =
      isNew && parts.length > 1 && at === 0 && typed[parts[1]] === '';
    const values = isWhole ? split(typed[parts[0]]) : typed;
    keep('');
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
    onEnter: (values) => {
      leave(values);
      // Whoever has corrected an old name, or has written the text already, may mean the next letter for the page, such as / to search.
      const text = kind.fields.find((field) => isWrittenApart(kind, field));
      if (isNew && text && !row[text.name]) writeOnIn(row.id);
    },
    // It leaves a name as it was. One that had none gets what was typed.
    onEscape: (values) => {
      if (isNew) return leave(values);
      keep('');
      onLeave();
    },
    onClickOutside: (_, values) => leave(values),
    onTab: (values) => {
      const next = inputs()[at + 1];
      if (next !== undefined) return next.focus();
      goOn(box.current, row.id);
      leave(values);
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
          onChange={(text) => change({ ...values, [part]: text })}
          onPaste={(event) => {
            const text = event.clipboardData.getData('text').trim();
            if (
              parts.length === 1 ||
              !/\s/.test(text) ||
              Object.values(values).some((text) => text !== '')
            ) {
              return;
            }
            event.preventDefault();
            change(split(text));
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
  const {
    field: fieldName,
    recordId,
    isRecordFieldReadOnly,
  } = useContext(FieldContext);
  const { kind, field, row } = useFieldHere();
  const { openRecordTitleCell, closeRecordTitleCell } = useRecordTitleCell();
  const id = getRecordFieldInputInstanceId({
    recordId: row?.id ?? '',
    fieldName,
    prefix: containerType,
  });
  const isOpen = useAtomComponentStateValue(
    isTitleCellInEditModeComponentState,
    id,
  );

  const isStill =
    isRecordFieldReadOnly || !kind || !field || !isWritten(kind, field);
  const [left] = useUnsent(titleOf(recordId));
  const [isLeft] = useState(left !== '');
  useEffect(() => {
    if (isLeft && !isStill) openRecordTitleCell(id);
  }, [isLeft, isStill, id, openRecordTitleCell]);

  if (kind === undefined || field === undefined || !row) return null;

  const parts =
    lookOf(field).as === 'name'
      ? partsOf(field).slice(1)
      : [lookOf(field).through ?? field.name];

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
