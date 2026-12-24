import { styled } from '@linaria/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { type Field, type Kind } from 'scope';
import { useIcons } from 'twenty-ui/icon';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

import { FieldDescriptionTooltip } from '@/object-record/record-field/ui/components/FieldDescriptionTooltip';
import { FieldInputEventContextProvider } from '@/object-record/record-field/ui/components/FieldInputEventContextProvider';
import {
  FieldContext,
  type GenericFieldContextType,
} from '@/object-record/record-field/ui/contexts/FieldContext';
import { FieldFocusContext } from '@/object-record/record-field/ui/contexts/FieldFocusContext';
import { useGetButtonIcon } from '@/object-record/record-field/ui/hooks/useGetButtonIcon';
import { useGetSecondaryFieldButton } from '@/object-record/record-field/ui/hooks/useGetSecondaryFieldButton';
import { useOpenFieldInputEditMode } from '@/object-record/record-field/ui/hooks/useOpenFieldInputEditMode';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { RecordInlineCellButton } from '@/object-record/record-inline-cell/components/RecordInlineCellEditButton';
import { RecordInlineCellEditMode } from '@/object-record/record-inline-cell/components/RecordInlineCellEditMode';
import { getRecordFieldInputInstanceId } from '@/object-record/utils/getRecordFieldInputId';
import { Input } from '@/records/Input';
import { Shown } from '@/records/Shown';
import { useSave } from '@/records/useSave';
import { isEmpty, mayEdit, type Row } from '@/records/values';
import { word } from '~/areas/word';
import { FieldMetadataType } from '~/generated-metadata/graphql';

const StyledCell = styled.div`
  align-items: center;
  box-sizing: border-box;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  user-select: none;
  width: 100%;
`;

const StyledLabel = styled.div`
  align-items: center;
  align-self: flex-start;
  color: ${themeCssVariables.font.color.tertiary};
  display: flex;
  flex-shrink: 0;
  font-size: ${themeCssVariables.font.size.sm};
  gap: ${themeCssVariables.spacing[1]};
  height: 24px;
`;

/* It takes its place without an icon too, so that the words stand in line. */
const StyledIcon = styled.div`
  display: flex;
  width: 16px;
`;

const StyledWords = styled.div`
  width: 90px;
`;

const StyledValue = styled.div<{ mayEdit: boolean }>`
  align-items: center;
  cursor: ${({ mayEdit }) => (mayEdit ? 'pointer' : 'default')};
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  min-height: 24px;
  min-width: 0;
  position: relative;
  user-select: text;
  width: 100%;
`;

const StyledShown = styled.div<{ isHovered: boolean; mayEdit: boolean }>`
  align-items: center;
  background-color: ${({ isHovered, mayEdit }) =>
    isHovered && mayEdit
      ? themeCssVariables.background.transparent.light
      : 'transparent'};
  border-radius: ${themeCssVariables.border.radius.md};
  color: ${themeCssVariables.font.color.primary};
  display: flex;
  min-height: 20px;
  min-width: 0;
  outline: 1px solid
    ${({ isHovered, mayEdit }) =>
      isHovered && !mayEdit
        ? themeCssVariables.border.color.medium
        : 'transparent'};
  overflow: hidden;
  padding: 2px ${themeCssVariables.spacing[1]};
`;

const StyledNothing = styled.div`
  color: ${themeCssVariables.font.color.light};
`;

const Buttons = ({ onEdit }: { onEdit?: () => void }) => {
  const Pencil = useGetButtonIcon();
  const others = useGetSecondaryFieldButton();

  return (
    <>
      {others.map(({ ariaLabel, Icon, onClick }) => (
        <RecordInlineCellButton
          key={ariaLabel}
          ariaLabel={ariaLabel}
          Icon={Icon}
          onClick={onClick}
        />
      ))}
      {onEdit !== undefined && Pencil !== undefined && (
        <RecordInlineCellButton Icon={Pencil} onClick={onEdit} />
      )}
    </>
  );
};

type CellProps = {
  kind: Kind;
  field: Field;
  row: Row;
  /** Where on the screen it stands, since the same field can stand in several places. */
  place: string;
  /** Whether the field's words stand before it. Without them they stand in it while it is empty. */
  isNamed?: boolean;
  lines?: number;
};

/** A field of a record on its page or on a card. A click edits it where it stands, for whoever may. */
export const Cell = ({
  kind,
  field,
  row,
  place,
  isNamed,
  lines,
}: CellProps) => {
  const theme = useTheme();
  const { getIcon } = useIcons();
  const save = useSave();
  const { openFieldInput, closeFieldInput } = useOpenFieldInputEditMode();
  const [isHovered, setIsHovered] = useState(false);
  const [isOpened, setIsOpened] = useState(false);

  const words = word(field.words);
  const may = mayEdit(kind, field, row);
  const isOpen = isOpened && may;
  const Icon = field.icon ? getIcon(field.icon) : undefined;
  const id = getRecordFieldInputInstanceId({
    recordId: row.id,
    fieldName: field.name,
    prefix: place,
  });
  const context = useMemo<GenericFieldContextType>(
    () => ({
      recordId: row.id,
      isLabelIdentifier: false,
      isRecordFieldReadOnly: !may,
      fieldDefinition: {
        fieldMetadataId: `${kind.name}.${field.name}`,
        label: words,
        iconName: field.icon ?? '',
        type: FieldMetadataType.TEXT,
        metadata: {
          fieldName: field.name,
          objectMetadataNameSingular: kind.name,
        },
      },
    }),
    [row.id, may, kind.name, field.name, field.icon, words],
  );
  const { fieldDefinition } = context;
  const cell = useMemo(
    () => ({ fieldDefinition, recordId: row.id, prefix: place }),
    [fieldDefinition, row.id, place],
  );
  const close = useCallback(() => {
    setIsOpened(false);
    setIsHovered(false);
  }, []);

  // The keyboard goes back when the input is left, and also when the record or the right to change it is gone.
  useEffect(() => {
    if (!isOpen) return undefined;
    openFieldInput(cell);

    return () => closeFieldInput(cell);
  }, [isOpen, cell, openFieldInput, closeFieldInput]);

  const press = () => {
    if (!may) return;
    if (field.type === 'flag') {
      void save(kind.name, row.id, { [field.name]: row[field.name] !== true });
    } else setIsOpened(true);
  };

  return (
    <FieldContext.Provider value={context}>
      <RecordFieldComponentInstanceContext.Provider value={{ instanceId: id }}>
        <FieldFocusContext.Provider
          value={{ isFocused: isHovered, setIsFocused: setIsHovered }}
        >
          <StyledCell
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            {isNamed && (
              <StyledLabel>
                <StyledIcon>
                  {Icon !== undefined && (
                    <Icon
                      size={theme.icon.size.md}
                      stroke={theme.icon.stroke.sm}
                    />
                  )}
                </StyledIcon>
                <StyledWords>
                  <FieldDescriptionTooltip
                    label={words}
                    description={field.description}
                    fallback={
                      <OverflowingTextWithTooltip text={words} lineClamp={1} />
                    }
                  />
                </StyledWords>
              </StyledLabel>
            )}
            <StyledValue mayEdit={may} id={id}>
              <StyledShown
                isHovered={isHovered}
                mayEdit={may}
                onClick={press}
                data-field={field.name}
              >
                {isEmpty(field, row) ? (
                  <StyledNothing>{words}</StyledNothing>
                ) : (
                  <Shown
                    field={field}
                    row={row}
                    lines={lines}
                    focused={isHovered}
                  />
                )}
              </StyledShown>
              {isHovered && !isOpen && !isEmpty(field, row) && (
                <Buttons onEdit={may ? press : undefined} />
              )}
              {isOpen && (
                <FieldInputEventContextProvider onClose={close}>
                  <RecordInlineCellEditMode>
                    <Input kind={kind} field={field} row={row} />
                  </RecordInlineCellEditMode>
                </FieldInputEventContextProvider>
              )}
            </StyledValue>
          </StyledCell>
        </FieldFocusContext.Provider>
      </RecordFieldComponentInstanceContext.Provider>
    </FieldContext.Provider>
  );
};
