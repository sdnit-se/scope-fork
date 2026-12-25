import { useLingui } from '@lingui/react/macro';
import {
  type CountryCode,
  isValidPhoneNumber,
  parsePhoneNumber,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';
import {
  type ClipboardEvent,
  type KeyboardEvent,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type Field } from 'scope';
import {
  absoluteUrlSchema,
  emailSchema,
  isValidDomain,
} from 'twenty-shared/utils';
import { Chip } from 'twenty-ui/primitives/data-display';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { MultiItemFieldAddButton } from '@/object-record/record-field/ui/meta-types/input/components/MultiItemFieldAddButton';
import { MultiItemFieldEditedItem } from '@/object-record/record-field/ui/meta-types/input/components/MultiItemFieldEditedItem';
import { MultiItemFieldInputRow } from '@/object-record/record-field/ui/meta-types/input/components/MultiItemFieldInputRow';
import { MultiItemFieldList } from '@/object-record/record-field/ui/meta-types/input/components/MultiItemFieldList';
import { MultiItemFieldMenuItem } from '@/object-record/record-field/ui/meta-types/input/components/MultiItemFieldMenuItem';
import { MultiItemFieldTextInput } from '@/object-record/record-field/ui/meta-types/input/components/MultiItemFieldTextInput';
import { useMultiItemFieldDismiss } from '@/object-record/record-field/ui/meta-types/input/hooks/useMultiItemFieldDismiss';
import { recordFieldInputIsFieldInErrorComponentState } from '@/object-record/record-field/ui/states/recordFieldInputIsFieldInErrorComponentState';
import { addressIn, apart } from '@/records/addresses';
import { led, useCopy, type Way, wayOf } from '@/records/Contacts';
import { keepTyped, keepUntilOpen } from '@/records/keepTyped';
import { letterOf } from '@/records/letterOf';
import { allAs, allIn, lookOf, type Row } from '@/records/values';
import { useTold } from '@/records/useTold';
import { ContactLink } from '@/ui/field/display/components/internal/ContactLink/ContactLink';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { normalizeSearchText } from 'twenty-ui/utilities';
import { soon } from '~/utils/soon';

const PhonesFieldPhoneInput = soon(
  () =>
    import('@/object-record/record-field/ui/meta-types/input/components/PhonesFieldPhoneInput').then(
      (it) => ({
        default: it.PhonesFieldPhoneInput,
      }),
    ),
  undefined,
  { StandIn: MultiItemFieldTextInput, isFirst: true },
);

/** A number as it is kept, however it was typed. What is none, or more than one, stays as it is. */
const numberIn = (text: string, defaultCountry?: CountryCode) => {
  const found = parsePhoneNumberFromString(text, {
    defaultCountry,
    extract: false,
  });

  return found && !found.ext ? found.number : text.trim();
};

/** What was typed or pasted, as it is kept. */
const cleaned = (
  way: Way | undefined,
  text: string,
  country?: CountryCode,
) =>
  way === 'mail'
    ? addressIn(text)
    : way === 'phone'
      ? numberIn(text, country)
      : text.trim();

const isRight = (way: Way | undefined, text: string) =>
  way === 'mail'
    ? emailSchema.safeParse(text).success && /@.*\../.test(text)
    : way === 'phone'
      ? isValidPhoneNumber(text)
      : way === 'web'
        ? // What is before an @ is somebody there, and no page.
          !/^[^/]*@/.test(text.replace(/^\w+:\/\//, '')) &&
          (isValidDomain(text) || absoluteUrlSchema.safeParse(text).success)
        : true;

type One = { value: string };

const reached =
  (way: Way) =>
  ({ value }: One) => {
    const { href, label } = led(way, value);

    return (
      <ContactLink href={href} onClick={(event) => event.stopPropagation()}>
        {label}
      </ContactLink>
    );
  };

const ONE = {
  mail: reached('mail'),
  phone: reached('phone'),
  web: reached('web'),
  none: ({ value }: One) => <Chip variant="soft">{value}</Chip>,
};

type SeveralProps = {
  field: Field;
  row: Row | null | undefined;
  /** What somebody typed on the cell to open it. */
  typed?: string;
};

/** Edits addresses, numbers, links and words of one's own: one, or as many as the field has room for, the main one first. */
export const Several = ({ field, row, typed }: SeveralProps) => {
  const { t } = useLingui();
  const copy = useCopy();
  const { onEnter, onEscape, onClickOutside, onSubmit, onTab, onShiftTab } =
    useContext(FieldInputEventContext);
  const setWrong = useSetAtomComponentState(
    recordFieldInputIsFieldInErrorComponentState,
  );
  const list = useRef<HTMLDivElement>(null);

  const way = wayOf(field);
  const alone =
    lookOf(field).more === undefined &&
    !['emails', 'phones', 'choices'].includes(field.type);

  // The one that the company is in, whatever the reader's browser says. The server reads a number without its country so too.
  const country = field.country as CountryCode | undefined;

  const [all, setAll] = useState(() => allIn(field, row));
  /** What is being typed, and in place of which one. It is a new one when that is past the last. */
  const [open, setOpen] = useState<{ at: number; text: string; was: string }>(
    () =>
      typed !== undefined
        ? {
            at: alone ? 0 : all.length,
            text: way === 'phone' ? '' : typed,
            was: '',
          }
        : alone
          ? { at: 0, text: all[0] ?? '', was: all[0] ?? '' }
          : { at: all.length === 0 ? 0 : -1, text: '', was: '' },
  );
  // The box for a number reads only what is typed in it.
  useLayoutEffect(
    () =>
      way === 'phone' && open.at >= 0 ? keepUntilOpen(typed) : undefined,
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [wrong, setIsWrong] = useState(false);
  const [sought, setSought] = useState('');
  const isOpen = open.at >= 0;
  const inPlace = isOpen && !alone && open.at < all.length;

  const { isTold, tell, forget, hold } = useTold();
  const say = (isWrong: boolean) => {
    if (isWrong) tell();
    else forget();
    setIsWrong(isWrong);
    setWrong(isWrong && all.length === 0);
  };
  const close = () => {
    setOpen({ at: -1, text: '', was: '' });
    say(false);
  };
  const type = (at: number, text = '') => {
    setOpen({ at, text, was: text });
    say(false);
  };
  const save = (next: string[]) => {
    setAll(next);
    onSubmit?.({ newValue: allAs(field, next), skipClose: true });
  };

  /** All with what is typed among them and without the one that goes, or nothing when what is typed is no such thing. */
  const withTyped = (gone?: number): string[] | undefined => {
    if (!isOpen || open.text === open.was)
      return gone === undefined ? all : all.toSpliced(gone, 1);
    const texts = (alone ? [open.text] : apart(open.text))
      .map((text) => cleaned(way, text, country))
      .filter((text) => text !== '');
    if (!texts.every((text) => isRight(way, text))) {
      say(true);

      return undefined;
    }

    return withThese(texts, gone);
  };
  const withThese = (texts: string[], gone?: number) => {
    const places = all.map((one, at) => (at === gone ? [] : [one]));
    places[isOpen ? open.at : all.length] = texts;

    return places
      .flat()
      .filter((one, at, those) => those.indexOf(one) === at);
  };
  /** Does something with another one, once what is being typed stands among them, and saves what comes of it. */
  const withAll =
    (does: (next: string[]) => string[], gone?: number) => () => {
      const those = withTyped(gone);
      if (those === undefined) return;
      const next = does(those);
      if (next !== all) save(next);
    };

  const enter = () => {
    const next = withTyped();
    if (next === undefined) return;
    if (alone) {
      onEnter?.({ newValue: allAs(field, next), skipPersist: next === all });

      return;
    }
    if (next !== all) save(next);
    close();
  };
  /** Goes on with what was typed. What is no address or number stays, and says so. */
  const leave = (out: typeof onTab) => () => {
    const next = withTyped();
    if (next === undefined) return;
    out?.({ newValue: allAs(field, next), skipPersist: next === all });
  };
  // Whoever has been told that it is no address, and leaves all the same, lets go of it.
  const escape = wrong
    ? () => onEscape?.({ skipPersist: true })
    : leave(onEscape);

  // While none of them is being typed the list has the keyboard, or whoever goes on typing would write to nobody.
  useEffect(() => {
    if (!isOpen) list.current?.focus({ preventScroll: true });
  }, [isOpen, all]);
  const goOn = (event: KeyboardEvent) => {
    const letter = letterOf(event.nativeEvent);
    if (isOpen || (!letter && (event.ctrlKey || event.metaKey || event.altKey)))
      return;
    const isList = event.target === event.currentTarget;
    if (event.key === 'Tab') leave(event.shiftKey ? onShiftTab : onTab)();
    else if (event.key === 'Enter' && isList) leave(onEnter)();
    else if (letter && isList) {
      if (way === 'phone') keepTyped(letter);
      setOpen({
        at: all.length,
        text: way === 'phone' ? '' : letter,
        was: '',
      });
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  useMultiItemFieldDismiss({
    containerRef: list,
    onEscape: escape,
    onClickOutside: (event) => {
      const isLetGo = isTold();
      const next = withTyped();
      if (next === undefined) {
        hold(event, isLetGo);
        if (isLetGo) escape();

        return;
      }
      onClickOutside?.({
        newValue: allAs(field, next),
        skipPersist: next === all,
        event,
      });
    },
  });

  const words = {
    mail: {
      one: t`Email`,
      add: t`Add Email`,
      wrong: t`It is not a valid email address. Check the spelling.`,
    },
    phone: {
      one: t`Phone`,
      add: t`Add Phone`,
      wrong: t`The number is not a valid phone number. Check the digits.`,
    },
    web: {
      one: t`URL`,
      add: t`Add URL`,
      wrong: t`It is not a valid web address. Check the spelling.`,
    },
    none: { one: t`Enter value`, add: t`Add Item`, wrong: '' },
  }[way ?? 'none'];

  const found = all
    .map((value, at) => ({ value, at }))
    .filter(({ value }) =>
      normalizeSearchText(value).includes(normalizeSearchText(sought)),
    );
  const shown = alone && isOpen ? [] : found;
  const compact = all.length > 0 && !alone ? 'compact' : 'default';
  /** The box for a number keeps nothing but its digits, so several in one line would become one that is none. */
  const pasteNumbers = (event: ClipboardEvent) => {
    const texts = apart(event.clipboardData.getData('text'));
    if (alone || texts.length < (isOpen ? 2 : 1)) return;
    if (!texts.every((text) => isValidPhoneNumber(text, country))) return;
    event.preventDefault();
    event.stopPropagation();
    save(withThese(texts.map((text) => parsePhoneNumber(text, country).number)));
    close();
  };
  const paste = (event: ClipboardEvent) => {
    if (way === 'phone') return pasteNumbers(event);
    if (isOpen || event.target !== event.currentTarget) return;
    event.preventDefault();
    const text = event.clipboardData.getData('text');
    setOpen({ at: all.length, text, was: '' });
  };
  const input = (
    <MultiItemFieldInputRow
      spacing={compact}
      hasPadding={!inPlace && shown.length > 0}
      onSave={enter}
      errorMessage={wrong ? words.wrong : undefined}
    >
      {way === 'phone' ? (
        <PhonesFieldPhoneInput
          autoFocus
          spacing={compact}
          placeholder={words.one}
          value={open.text}
          hasError={wrong}
          defaultCountry={country}
          onChange={(text) => {
            setOpen({ ...open, text });
            say(false);
          }}
          onEnter={enter}
          onTab={leave(onTab)}
          onShiftTab={leave(onShiftTab)}
          shouldPreventTabNavigation
        />
      ) : (
        <MultiItemFieldTextInput
          autoFocus
          spacing={compact}
          placeholder={words.one}
          value={open.text}
          hasError={wrong}
          onChange={(text) => {
            setOpen({ ...open, text });
            say(false);
          }}
          onEnter={enter}
          onTab={leave(onTab)}
          onShiftTab={leave(onShiftTab)}
          shouldPreventTabNavigation
        />
      )}
    </MultiItemFieldInputRow>
  );

  return (
    <div
      ref={list}
      tabIndex={-1}
      style={{ outline: 'none' }}
      onKeyDown={goOn}
      onPasteCapture={paste}
    >
      <MultiItemFieldList
        hasItems={shown.length > 0}
        shouldShowSearch={all.length > 3 && !isOpen}
        searchFilter={sought}
        onSearchFilterChange={setSought}
        footerInput={isOpen && !inPlace ? input : undefined}
        addButton={
          (!isOpen || inPlace) && !(alone && all.length > 0) ? (
            <MultiItemFieldAddButton
              label={words.add}
              onClick={withAll((next) => {
                setSought('');
                type(next.length);

                return next;
              })}
            />
          ) : undefined
        }
      >
        {shown.map(({ value, at }, position) =>
          inPlace && at === open.at ? (
            <MultiItemFieldEditedItem
              key={value}
              hasSeparatorBefore={position > 0}
              hasSeparatorAfter={position < shown.length - 1}
            >
              {input}
            </MultiItemFieldEditedItem>
          ) : (
            <MultiItemFieldMenuItem
              key={value}
              dropdownId={`several-${field.name}-${at}`}
              value={value}
              DisplayComponent={ONE[way ?? 'none']}
              showPrimaryIcon={way !== undefined && at === 0 && all.length > 1}
              showSetAsPrimaryButton={way !== undefined && at > 0}
              showCopyButton
              onCopy={(value) => copy(way, value)}
              onEdit={withAll((next) => {
                type(next === all ? at : next.indexOf(value), value);

                return next;
              })}
              onSetAsPrimary={withAll((next) => {
                close();

                return [value, ...next.filter((one) => one !== value)];
              }, at)}
              onDelete={withAll((next) => {
                if (next.length > 0) close();
                else type(0);

                return next;
              }, at)}
            />
          ),
        )}
      </MultiItemFieldList>
    </div>
  );
};
