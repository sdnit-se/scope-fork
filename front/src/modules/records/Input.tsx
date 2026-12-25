import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { lazy, Suspense, useContext, useLayoutEffect, useState } from 'react';
import { createPath, useLocation } from 'react-router-dom';
import { type Choice, type Field, type Kind, type Money } from 'scope';
import { Temporal } from 'temporal-polyfill';
import { Key } from 'ts-key-enum';
import { SettingsPath } from 'twenty-shared/types';
import { type SelectOption } from 'twenty-ui/primitives/input';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { getSeparatorsForNumberFormat } from '@/localization/utils/getSeparatorsForNumberFormat';
import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { FieldInputDropdown } from '@/object-record/record-field/ui/meta-types/input/components/FieldInputDropdown';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { recordFieldInputIsFieldInErrorComponentState } from '@/object-record/record-field/ui/states/recordFieldInputIsFieldInErrorComponentState';
import { AboutInput } from '@/records/AboutInput';
import { keepTyped } from '@/records/keepTyped';
import { useKind } from '@/records/kinds';
import { LinkInput } from '@/records/LinkInput';
import { NameInput } from '@/records/NameInput';
import { PartsInput } from '@/records/PartsInput';
import { amountIn, inThrees, isInPoints } from '@/records/numbers';
import { useNumbers } from '@/records/useNumbers';
import { Several } from '@/records/Several';
import { wordOf } from '@/records/Shown';
import { useTold } from '@/records/useTold';
import { isAbout, isWrittenApart, lookOf, type Row } from '@/records/values';
import { wayOf } from '@/records/Contacts';
import { BooleanInput } from '@/ui/field/input/components/BooleanInput';
import { FieldInputContainer } from '@/ui/field/input/components/FieldInputContainer';
import { InputSorry } from '@/ui/field/input/components/InputSorry';
import { MultiSelectInput } from '@/ui/field/input/components/MultiSelectInput';
import { StyledFieldInputSuffix } from '@/ui/field/input/components/StyledFieldInputSuffix';
import { TextAreaInput } from '@/ui/field/input/components/TextAreaInput';
import { TextInput } from '@/ui/field/input/components/TextInput';
import { useTypedDates } from '@/ui/input/components/internal/date/hooks/useTypedDates';
import { SelectInput } from '@/ui/input/components/SelectInput';
import { PAGE_GOES } from '@/ui/input/hooks/useLeaveInput';
import { filterSelectOptionsBySearch } from '@/ui/input/utils/filterSelectOptionsBySearch';
import { currentFocusIdSelector } from '@/ui/utilities/focus/states/currentFocusIdSelector';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { word } from '~/areas/word';
import { useNavigateSettings } from '~/hooks/useNavigateSettings';
import { soon } from '~/utils/soon';

const useInstance = () =>
  useAvailableComponentInstanceIdOrThrow(RecordFieldComponentInstanceContext);

/** Stands where the input is going to, and is left with Escape as that is. Otherwise it opened after somebody had left it. */
const Coming = () => {
  const { onCancel } = useContext(FieldInputEventContext);
  useHotkeysOnFocusedElement({
    keys: Key.Escape,
    callback: () => onCancel?.(),
    focusId: useInstance(),
    dependencies: [onCancel],
  });

  return null;
};

const CurrencyInput = soon(
  () =>
    import('@/ui/field/input/components/CurrencyInput').then((it) => ({
      default: it.CurrencyInput,
    })),
  <Coming />,
);
const DateInput = soon(
  () =>
    import('@/ui/field/input/components/DateInput').then((it) => ({
      default: it.DateInput,
    })),
  <Coming />,
);
const DateTimeInput = soon(
  () =>
    import('@/ui/field/input/components/DateTimeInput').then((it) => ({
      default: it.DateTimeInput,
    })),
  <Coming />,
);

const DataInput = lazy(() => import('@/records/DataInput'));
const ProseInput = lazy(() => import('@/records/ProseInput'));

type InputProps = {
  kind: Kind;
  field: Field;
  row: Row | null | undefined;
  /** What somebody typed on the cell to open it, which takes the place of what stood there. */
  typed?: string;
  /** Whether nothing but the value is kept of it, so that no record can be made for a link to lead to. */
  isAlone?: boolean;
};

type Out = MouseEvent | TouchEvent;

const numberSorry = () =>
  t`The number could not be read. Write it in digits, such as 1500 or 12,5.`;

/** What a box does when somebody leaves it, by whatever way. `read` makes what is to be saved of the text, or nothing if there is nothing to save. */
const useLeaving = <T,>(field: Field, read: (from: T) => unknown) => {
  const { onEnter, onEscape, onTab, onShiftTab, onClickOutside } = useContext(
    FieldInputEventContext,
  );
  const out = (from: T) => {
    const value = read(from);

    return value === undefined
      ? { skipPersist: true }
      : { newValue: { [field.name]: value } };
  };

  return {
    onEnter: (from: T) => onEnter?.(out(from)),
    onEscape: (from: T) => onEscape?.(out(from)),
    onTab: (from: T) => onTab?.(out(from)),
    onShiftTab: (from: T) => onShiftTab?.(out(from)),
    onClickOutside: (event: Out, from: T) =>
      onClickOutside?.({ ...out(from), event }),
  };
};

/** The same for a box in which what is typed can be no such thing. That stays there, and `sorryOf` says what is wrong with it. */
const useReading = <T,>(
  field: Field,
  read: (from: T) => unknown,
  sorryOf: (from: T) => string,
) => {
  const leaving = useLeaving(field, read);
  const store = useStore();
  const instanceId = useInstance();
  const [sorry, setSorry] = useState<string>();
  const { isTold, tell, forget, hold } = useTold();
  const stays = (from: T) => {
    if (read(from) !== undefined) return false;
    setSorry(sorryOf(from));
    tell();

    return true;
  };
  const unless = (leave: (from: T) => void) => (from: T) => {
    if (!stays(from)) leave(from);
  };

  return {
    sorry,
    /** Whoever goes on typing puts it right. */
    onTyping: () => {
      setSorry(undefined);
      forget();
    },
    leaving: {
      onEnter: unless(leaving.onEnter),
      onTab: unless(leaving.onTab),
      onShiftTab: unless(leaving.onShiftTab),
      // Whoever has been told, and leaves all the same, lets go of it.
      onEscape: sorry === undefined ? unless(leaving.onEscape) : leaving.onEscape,
      onClickOutside: (event: Out, from: T) => {
        // The list of currencies or of months, which was opened from the box, has the keyboard. A press there is none beside it.
        if (
          event.type !== PAGE_GOES &&
          store.get(currentFocusIdSelector.atom) !== instanceId
        )
          return;
        const isLetGo = isTold();
        if (!stays(from)) return leaving.onClickOutside(event, from);
        hold(event, isLetGo);
        if (isLetGo) leaving.onEscape(from);
      },
    },
  };
};

const Text = ({ field, row, typed }: InputProps) => {
  const [was] = useState(String(row?.[field.name] ?? ''));

  return (
    <FieldInputContainer>
      <TextAreaInput
        instanceId={useInstance()}
        autoFocus
        placeholder={word(field.words)}
        value={typed ?? was}
        {...useLeaving(field, (text: string) =>
          // Spaces that somebody wrote around it stay until the text is changed.
          text === was ? undefined : text.trim() || null,
        )}
      />
    </FieldInputContainer>
  );
};

const Number = ({ field, row, typed }: InputProps) => {
  const { isShare, read: numberIn, write } = useNumbers(field);
  const value = row?.[field.name];
  const [was] = useState(() => (typeof value === 'number' ? write(value) : ''));
  // One that somebody reads and leaves is as it was, also when nobody would type it so.
  const read = (text: string) =>
    text === was ? (value ?? null) : numberIn(text);
  const { sorry, onTyping, leaving } = useReading(field, read, numberSorry);
  const setWrong = useSetAtomComponentState(
    recordFieldInputIsFieldInErrorComponentState,
  );

  return (
    <div>
      <FieldInputContainer>
        <TextInput
          instanceId={useInstance()}
          autoFocus
          selectOnFocus={typed === undefined}
          shouldTrim={false}
          placeholder={word(field.words)}
          value={typed ?? was}
          onChange={(text) => {
            setWrong(read(text) === undefined);
            onTyping();
          }}
          copyButton={!isShare}
          aria-invalid={sorry !== undefined || undefined}
          {...leaving}
        />
        {isShare && (
          <StyledFieldInputSuffix
            data-globally-prevent-click-outside="true"
            onMouseDown={(event) => event.preventDefault()}
          >
            %
          </StyledFieldInputSuffix>
        )}
      </FieldInputContainer>
      <InputSorry sorry={sorry} />
    </div>
  );
};

const StyledMoney = styled.div`
  width: 100%;
`;

/** The currencies that somebody may write beside an amount, to be told that the box is in another one. */
const USUAL = ['SEK', 'EUR', 'USD', 'NOK', 'DKK', 'GBP'];

const Amount = ({ field, row, typed }: InputProps) => {
  const now = row?.[field.name] as Money | null | undefined;
  const { numberFormat } = useNumberFormat();
  const marks = getSeparatorsForNumberFormat(numberFormat);
  const [currency, setCurrency] = useState(
    now?.currency ?? lookOf(field).currency ?? 'SEK',
  );
  const [text, setText] = useState(
    () =>
      typed ??
      inThrees(String(now?.amount ?? '').replace('.', marks.radix), marks),
  );
  const { sorry, onTyping, leaving } = useReading(
    field,
    (text: string) => {
      const amount = amountIn(text, marks, currency);

      return typeof amount === 'number' ? { amount, currency } : amount;
    },
    (text) => {
      const other = USUAL.find(
        (one) => typeof amountIn(text, marks, one) === 'number',
      );
      if (other)
        return t`The amount is in ${other}, and the box is in ${currency}. Choose ${other} beside it first.`;

      return isInPoints(text)
        ? t`Write the amount without points, such as 150 000.`
        : t`The amount could not be read. Write it in digits, such as 150 000 or 150 000,50.`;
    },
  );

  return (
    <StyledMoney>
      <CurrencyInput
        instanceId={useInstance()}
        autoFocus
        selectOnFocus={typed === undefined}
        placeholder={word(field.words)}
        value={text}
        sorry={sorry}
        currencyCode={currency}
        onChange={(next, isAtEnd) => {
          // The digits are put in threes as they come at the end. Elsewhere in it, or when some are taken away, the browser would move the cursor
          // to the end, and the next digit would land there.
          setText(
            isAtEnd && next.length > text.length ? inThrees(next, marks) : next,
          );
          onTyping();
        }}
        onSelect={(currency) => {
          setCurrency(currency);
          onTyping();
        }}
        {...leaving}
      />
    </StyledMoney>
  );
};

const Day = ({ field, row, typed }: InputProps) => {
  const { onSubmit } = useContext(FieldInputEventContext);
  const { readDay, writeDay } = useTypedDates();
  const value = row?.[field.name];
  const [was] = useState(() =>
    typeof value === 'string' ? writeDay(Temporal.PlainDate.from(value)) : '',
  );
  const [text, setText] = useState(typed ?? was);
  const { sorry, onTyping, leaving } = useReading(
    field,
    (day: Temporal.PlainDate | null | undefined) => day && day.toString(),
    () => t`The date could not be read. Write it such as 2026-12-24 or 24 Dec.`,
  );
  const pick = (day: string | null) =>
    onSubmit?.({ newValue: { [field.name]: day } });

  return (
    <DateInput
      instanceId={useInstance()}
      text={text}
      day={readDay(text)}
      isBegun={typed !== undefined}
      sorry={sorry}
      onType={(text) => {
        setText(text);
        onTyping();
      }}
      onPick={pick}
      onClear={() => pick(null)}
      {...leaving}
    />
  );
};

const Moment = ({ field, row, typed }: InputProps) => {
  const { onSubmit } = useContext(FieldInputEventContext);
  const { now, readMoment, readTime, writeMoment, writeTime } = useTypedDates();
  const value = row?.[field.name];
  const [was] = useState(() =>
    typeof value === 'string'
      ? Temporal.Instant.from(value).toZonedDateTimeISO(now.timeZoneId)
      : null,
  );
  const [text, setText] = useState(typed ?? (was ? writeMoment(was) : ''));
  /** What is typed in the box for the time alone, for as long as nothing else has been. */
  const [time, setTime] = useState<string>();
  const { sorry, onTyping, leaving } = useReading(
    field,
    (at: Temporal.ZonedDateTime | null | undefined) =>
      at && (at === was ? value : at.toInstant().toString()),
    () =>
      t`The date and time could not be read. Write them such as 2026-12-24 08:30.`,
  );

  const rest = (was ?? now).round({ smallestUnit: 'minute', roundingMode: 'trunc' });
  // It is saved to the second, and the box shows less.
  const said =
    was && text === writeMoment(was)
      ? was
      : readMoment(text, rest)?.toZonedDateTime(now.timeZoneId);
  const at = text.trim() === '' ? null : said;
  const isTimeWrong = time !== undefined && readTime(time) === undefined;
  const write = (at: Temporal.ZonedDateTime) => {
    setText(writeMoment(at));
    onTyping();
  };
  const pick = (at: string | null) =>
    onSubmit?.({ newValue: { [field.name]: at } });

  return (
    <DateTimeInput
      instanceId={useInstance()}
      text={text}
      time={time ?? (at ? writeTime(at) : '')}
      at={isTimeWrong ? undefined : at}
      isBegun={typed !== undefined}
      sorry={sorry}
      onType={(text) => {
        setText(text);
        setTime(undefined);
        onTyping();
      }}
      onTypeTime={(time) => {
        setTime(time);
        onTyping();
        const read = readTime(time);
        if (read) write((at ?? rest).withPlainTime(read));
      }}
      onPick={(day) =>
        pick(
          Temporal.PlainDate.from(day)
            .toZonedDateTime({
              timeZone: now.timeZoneId,
              plainTime: (at ?? rest).toPlainTime(),
            })
            .toInstant()
            .toString(),
        )
      }
      onClear={() => pick(null)}
      {...leaving}
    />
  );
};

const Yes = ({ field, row }: InputProps) => {
  const { onSubmit } = useContext(FieldInputEventContext);

  return (
    <BooleanInput
      value={row?.[field.name] === true}
      onToggle={(value) => onSubmit?.({ newValue: { [field.name]: value } })}
    />
  );
};

/** The choices to pick from: those that are not retired, and those that the record has. */
export const optionsOf = (choices: Choice[], has: unknown): SelectOption[] =>
  choices
    .filter(
      ({ is, retired }) =>
        !retired || (Array.isArray(has) ? has.includes(is) : has === is),
    )
    .map((choice) => ({
      value: choice.is,
      label: wordOf(choice),
      color: (choice.color as SelectOption['color']) ?? 'transparent',
    }));

/** Leads to the field's settings with a new choice filled in, for whoever may change what there is to choose from. */
const useAddChoice = (kind: Kind, field: Field) => {
  const goTo = useNavigateSettings();
  const here = useLocation();
  if (!useKind('field')?.may.includes('change')) return undefined;

  return (newOption: string) =>
    goTo(
      SettingsPath.ObjectFieldEdit,
      { objectNamePlural: kind.name, fieldName: field.name },
      { newOption },
      { state: { returnTo: createPath(here) } },
    );
};

/** The choice that somebody means who types a word of it and goes on with Tab: the one that Enter would pick. */
const useMeant = (options: SelectOption[], typed = '') => {
  const [words, setWords] = useState(typed);

  return {
    words,
    setWords,
    meant:
      words.trim() === ''
        ? undefined
        : filterSelectOptionsBySearch({ options, searchFilter: words })[0]
            ?.value,
  };
};

const One = ({ kind, field, row, typed }: InputProps) => {
  const { onSubmit, onCancel } = useContext(FieldInputEventContext);
  const value = (row?.[field.name] ?? null) as string | null;
  const options = optionsOf(field.choices ?? [], value);
  const { meant, words, setWords } = useMeant(options, typed);
  const pick = (value: string | null) =>
    onSubmit?.({ newValue: { [field.name]: value } });

  return (
    <FieldInputDropdown
      label={word(field.words)}
      value={{ [field.name]: meant ?? value }}
      words={words}
      onDismiss={() => onCancel?.()}
    >
      <SelectInput
        typed={typed}
        onWords={setWords}
        options={options}
        value={value}
        onOptionSelected={({ value }) => pick(value)}
        onClear={field.needed ? undefined : () => pick(null)}
        onAddSelectOption={useAddChoice(kind, field)}
      />
    </FieldInputDropdown>
  );
};

const Many = ({ kind, field, row, typed }: InputProps) => {
  const { onSubmit, onEnter } = useContext(FieldInputEventContext);
  const [all, setAll] = useState((row?.[field.name] ?? []) as string[]);
  const newValue = { [field.name]: all.length > 0 ? all : null };
  const options = optionsOf(field.choices ?? [], all);
  const { meant, words, setWords } = useMeant(options, typed);

  return (
    <FieldInputDropdown
      label={word(field.words)}
      multiple
      value={
        meant === undefined || all.includes(meant)
          ? newValue
          : { [field.name]: [...all, meant] }
      }
      words={words}
      // What is ticked stands by whatever way somebody leaves the list, since nothing in it says that it would not.
      onDismiss={() => onSubmit?.({ newValue })}
    >
      <MultiSelectInput
        typed={typed}
        onWords={setWords}
        options={options}
        values={all}
        onOptionSelected={(all) => {
          setAll(all ?? []);
          // Those words have done what they were typed for.
          setWords('');
        }}
        onEnter={() => (onEnter ?? onSubmit)?.({ newValue })}
        onAddSelectOption={useAddChoice(kind, field)}
      />
    </FieldInputDropdown>
  );
};

const Secret = ({ field }: InputProps) => (
  <FieldInputContainer>
    <TextInput
      instanceId={useInstance()}
      autoFocus
      copyButton={false}
      placeholder={t`Write a new one`}
      value=""
      {...useLeaving(field, (text: string) => text || undefined)}
    />
  </FieldInputContainer>
);

/** What each sort of field is edited in. */
const InputOf = (props: InputProps) => {
  const { field } = props;

  if (wayOf(field) !== undefined) return <Several {...props} />;
  if (lookOf(field).as === 'name') return <NameInput {...props} />;
  if (lookOf(field).as === 'parts') return <PartsInput {...props} />;

  switch (field.type) {
    case 'text':
    case 'email':
    case 'phone':
    case 'web':
    case 'id':
      return <Text {...props} />;
    case 'number':
      return <Number {...props} />;
    case 'money':
      return <Amount {...props} />;
    case 'flag':
      return <Yes {...props} />;
    case 'date':
      return <Day {...props} />;
    case 'time':
      return <Moment {...props} />;
    case 'choice':
      return field.choices ? <One {...props} /> : <Text {...props} />;
    case 'choices':
    case 'emails':
    case 'phones':
      return field.choices ? <Many {...props} /> : <Several {...props} />;
    case 'link':
    case 'any':
      return <LinkInput {...props} />;
    case 'links':
      return isAbout(field) ? <AboutInput row={props.row} typed={props.typed} /> : null;
    case 'secret':
      return <Secret {...props} />;
    case 'prose':
      return <ProseInput {...props} />;
    case 'data':
      return <DataInput {...props} />;
  }
};

/**
 * Edits what a record has in a field. It stands in a cell that says who has the keyboard and what happens when somebody
 * leaves it, and what it gives that is `Values`: the fields to save.
 */
export const Input = (props: InputProps) => {
  const { kind, field, typed } = props;
  const [begun] = useState(isWrittenApart(kind, field) ? typed : undefined);
  // Several of one's own begin with a list, where nobody writes until they choose to.
  const isTyped =
    !['flag', 'data'].includes(field.type) &&
    wayOf(field) === undefined &&
    (field.type !== 'choices' || Boolean(field.choices));
  // Some of them are fetched when they are opened, and whoever goes on writing does not wait for that.
  useLayoutEffect(
    () => (isTyped ? keepTyped(begun) : undefined),
    [isTyped, begun],
  );

  return (
    <Suspense fallback={<Coming />}>
      <InputOf {...props} />
    </Suspense>
  );
};
