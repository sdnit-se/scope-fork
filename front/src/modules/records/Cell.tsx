import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { type Field, type Kind } from 'scope';
import { IconChevronDown, useIcons } from 'twenty-ui/icon';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

import { FieldDescriptionTooltip } from '@/object-record/record-field/ui/components/FieldDescriptionTooltip';
import { FieldInputEventContextProvider } from '@/object-record/record-field/ui/components/FieldInputEventContextProvider';
import {
  FieldContext,
  type FieldContextType,
} from '@/object-record/record-field/ui/contexts/FieldContext';
import { FieldFocusContext } from '@/object-record/record-field/ui/contexts/FieldFocusContext';
import { useGetButtonIcon } from '@/object-record/record-field/ui/hooks/useGetButtonIcon';
import { useGetSecondaryFieldButton } from '@/object-record/record-field/ui/hooks/useGetSecondaryFieldButton';
import { useOpenFieldInputEditMode } from '@/object-record/record-field/ui/hooks/useOpenFieldInputEditMode';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { RecordInlineCellButton } from '@/object-record/record-inline-cell/components/RecordInlineCellEditButton';
import { RecordInlineCellEditMode } from '@/object-record/record-inline-cell/components/RecordInlineCellEditMode';
import { getRecordFieldInputInstanceId } from '@/object-record/utils/getRecordFieldInputId';
import { goOn } from '@/records/goOn';
import { hold } from 'scope';
import { Input } from '@/records/Input';
import { useNow } from '@/records/seen';
import { Shown } from '@/records/Shown';
import { useSave } from '@/records/useSave';
import { isEmpty, mayEdit, type Row } from '@/records/values';
import { word } from '~/areas/word';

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

const StyledTitle = styled.div`
  color: ${themeCssVariables.font.color.light};
  font-size: ${themeCssVariables.font.size.xs};
  font-weight: ${themeCssVariables.font.weight.semiBold};
`;

const StyledBox = styled.div`
  background: ${themeCssVariables.background.transparent.lighter};
  border: 1px solid ${themeCssVariables.border.color.medium};
  border-radius: ${themeCssVariables.border.radius.sm};
  box-sizing: border-box;
  cursor: pointer;
  min-height: ${themeCssVariables.spacing[8]};
  padding: 3px ${themeCssVariables.spacing[1]};
  width: 100%;

  &:focus {
    border-color: ${themeCssVariables.color.blue};
    outline: none;
  }
`;

/** What stands in an empty box: that one picks something there, or how one writes. */
const StyledHint = styled.div`
  align-items: center;
  color: ${themeCssVariables.font.color.light};
  display: flex;
  justify-content: space-between;
  padding: 0 ${themeCssVariables.spacing[1]};
  width: 100%;
`;

const PICKED: Field['type'][] = ['choice', 'choices', 'link', 'links', 'any'];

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
  min-width: ${themeCssVariables.spacing[4]};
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
  /** Whether it stays empty while it is, as in a table that has the words above it. */
  isBlank?: boolean;
  /** Whether it is the first line of a card, which unfolds where it is pressed beside the value. */
  isHead?: boolean;
  lines?: number;
};

type BoxProps = Pick<CellProps, 'kind' | 'field' | 'row' | 'place'> & {
  /** Whether it waits for what is typed from the start. */
  isOpenAtFirst?: boolean;
};

/** What a cell needs in any form: whether it may be edited and is, and what stands around it for the buttons and the input. */
const useCell = (
  {
    kind,
    field,
    row: given,
    place,
  }: Pick<CellProps, 'kind' | 'field' | 'row' | 'place'>,
  isOpenAtFirst = false,
) => {
  const row = useNow(given);
  const save = useSave();
  const { openFieldInput, closeFieldInput } = useOpenFieldInputEditMode();
  const [isHovered, setIsHovered] = useState(false);

  const words = word(field.words);
  const may = mayEdit(kind, field, row);
  // Whoever is writing when somebody throws the record away or takes the right to change it finishes, and is told by the server why it is not
  // saved. An input that is only gone would take their words with it.
  const [isOpen, setIsOpened] = useState(isOpenAtFirst && may);
  const id = getRecordFieldInputInstanceId({
    recordId: row.id,
    fieldName: field.name,
    prefix: place,
  });
  const context = useMemo<FieldContextType>(
    () => ({
      kind: kind.name,
      recordId: row.id,
      field: field.name,
      words,
      isRecordFieldReadOnly: !may,
    }),
    [kind.name, row.id, field.name, words, may],
  );
  const cell = useMemo(
    () => ({ field: field.name, recordId: row.id, prefix: place }),
    [field.name, row.id, place],
  );
  const close = useCallback(() => {
    setIsOpened(false);
    setIsHovered(false);
  }, []);

  // The keyboard goes back when the input is left, and also when the record is gone.
  useEffect(() => {
    if (!isOpen) return undefined;
    openFieldInput(cell);

    return () => closeFieldInput(cell);
  }, [isOpen, cell, openFieldInput, closeFieldInput]);

  // In a list beside a record it would go with its row.
  useLayoutEffect(
    () =>
      isOpen && document.getElementById(id)?.closest('[data-row]')
        ? hold()
        : undefined,
    [isOpen, id],
  );

  const press = () => {
    if (!may) return;
    if (field.type === 'flag') {
      void save(kind.name, row.id, { [field.name]: row[field.name] !== true });
    } else setIsOpened(true);
  };

  return {
    id,
    row,
    words,
    may,
    isOpen,
    isHovered,
    setIsHovered,
    press,
    close,
    around: (children: ReactNode) => (
      <FieldContext.Provider value={context}>
        <RecordFieldComponentInstanceContext.Provider
          value={{ instanceId: id }}
        >
          <FieldFocusContext.Provider
            value={{ isFocused: isHovered, setIsFocused: setIsHovered }}
          >
            {children}
          </FieldFocusContext.Provider>
        </RecordFieldComponentInstanceContext.Provider>
      </FieldContext.Provider>
    ),
  };
};

/** A field of a record on its page or on a card. A click edits it where it stands, for whoever may. */
export const Cell = (props: CellProps) => {
  const { kind, field, isNamed, isBlank, isHead, lines } = props;
  const theme = useTheme();
  const { getIcon } = useIcons();
  const { around, close, id, isHovered, isOpen, may, press, row, ...cell } =
    useCell(props);
  const { words, setIsHovered } = cell;
  const shown = useRef<HTMLDivElement>(null);
  const Icon = field.icon ? getIcon(field.icon) : undefined;

  return around(
    <StyledCell
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {isNamed && (
        <StyledLabel>
          <StyledIcon>
            {Icon !== undefined && (
              <Icon size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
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
      <StyledValue
        mayEdit={may}
        id={id}
        onClick={(event) => {
          // Beside a short value the hand shows too. What stands open there belongs to this without lying in it, and is no press on it. Whoever
          // marks the value and lets go beside it wants the words, to copy them.
          if (
            event.target === event.currentTarget &&
            field.type !== 'flag' &&
            !isHead &&
            window.getSelection()?.isCollapsed !== false
          )
            press();
        }}
      >
        <StyledShown
          isHovered={isHovered}
          mayEdit={may}
          onClick={press}
          ref={shown}
          data-field={field.name}
          data-writes={may && field.type !== 'flag' ? row.id : undefined}
        >
          {isEmpty(field, row) ? (
            <StyledNothing>{isBlank ? null : words}</StyledNothing>
          ) : (
            <Shown field={field} row={row} lines={lines} focused={isHovered} />
          )}
        </StyledShown>
        {isHovered && !isOpen && !isEmpty(field, row) && (
          <Buttons onEdit={may ? press : undefined} />
        )}
        {isOpen && (
          <FieldInputEventContextProvider
            onClose={close}
            onGoOn={(isBack) => goOn(shown.current, row.id, isBack)}
          >
            <RecordInlineCellEditMode>
              <Input kind={kind} field={field} row={row} />
            </RecordInlineCellEditMode>
          </FieldInputEventContextProvider>
        )}
      </StyledValue>
    </StyledCell>,
  );
};

/** A field in a form: its words over a box, which opens where it stands when it is clicked or reached with the keyboard. */
export const BoxedCell = ({ isOpenAtFirst, ...props }: BoxProps) => {
  const { kind, field } = props;
  const { around, close, id, isOpen, press, row, words } = useCell(
    props,
    isOpenAtFirst,
  );

  // The keyboard comes back to the box when what was open in it is gone, or Tab would begin at the top of the page.
  const box = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const isBack = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !isOpen && document.activeElement === document.body) {
      isBack.current = true;
      box.current?.focus({ preventScroll: true });
      isBack.current = false;
    }
    wasOpen.current = isOpen;
  }, [isOpen]);

  return around(
    <div>
      <StyledTitle>{words}</StyledTitle>
      <StyledBox
        ref={box}
        style={field.type === 'prose' ? { minHeight: 84 } : undefined}
        tabIndex={0}
        aria-label={words}
        data-field={field.name}
        onClick={isOpen ? undefined : press}
        onFocus={(event) => {
          // A click opens it by itself, and what stands in the box has a focus of its own.
          if (
            event.target === event.currentTarget &&
            !isBack.current &&
            event.target.matches(':focus-visible') &&
            field.type !== 'flag'
          )
            press();
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || isOpen) return;
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          press();
        }}
      >
        <StyledValue mayEdit id={id}>
          {!isEmpty(field, row) ? (
            <Shown field={field} row={row} lines={5} />
          ) : PICKED.includes(field.type) ? (
            <StyledHint aria-hidden>
              {t`Select`}
              <IconChevronDown size={14} />
            </StyledHint>
          ) : field.type === 'prose' ? (
            <StyledHint aria-hidden>
              {t`Type '/' for commands, '@' for mentions`}
            </StyledHint>
          ) : null}
          {isOpen && (
            <FieldInputEventContextProvider onClose={close}>
              <RecordInlineCellEditMode>
                <Input kind={kind} field={field} row={row} />
              </RecordInlineCellEditMode>
            </FieldInputEventContextProvider>
          )}
        </StyledValue>
      </StyledBox>
    </div>,
  );
};
