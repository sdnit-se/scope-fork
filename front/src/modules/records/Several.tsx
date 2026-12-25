import { useLingui } from '@lingui/react/macro';
import {
  type CountryCode,
  isValidPhoneNumber,
  parsePhoneNumber,
} from 'libphonenumber-js';
import { type ClipboardEvent, useContext, useRef, useState } from 'react';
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
import { led, useCopy, type Way, wayOf } from '@/records/Contacts';
import { allAs, allIn, lookOf, type Row } from '@/records/values';
import { ContactLink } from '@/ui/field/display/components/internal/ContactLink/ContactLink';
import { useSetAtomComponentState } from '@/ui/utilities/state/jotai/hooks/useSetAtomComponentState';
import { moveArrayItem } from '~/utils/array/moveArrayItem';
import { normalizeSearchText } from 'twenty-ui/utilities';
import { soon } from '~/utils/soon';

const PhonesFieldPhoneInput = soon(
  () =>
    import('@/object-record/record-field/ui/meta-types/input/components/PhonesFieldPhoneInput').then(
      (it) => ({
        default: it.PhonesFieldPhoneInput,
      }),
    ),
  null,
);

const NAMED = /^[^<>]*<([^<>]*)>$/;

/** What was typed or pasted, such as `Åsa <asa@fjell.example>` or a link to write to her, as it is kept. */
const cleaned = (way: Way | undefined, text: string) =>
  way === 'mail'
    ? (NAMED.exec(text.trim())?.[1] ?? text)
        .trim()
        .replace(/^mailto:/i, '')
        .replace(/[.,;]+$/, '')
    : text.trim();

/** Several that stand in one line, as an address line of Outlook has them. A comma within quotes belongs to a name. */
const apart = (text: string) =>
  text
    .split(/[;\n]|\s\/\s|,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map((one) => one.trim())
    .filter((one) => one !== '');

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
  const { t, i18n } = useLingui();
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

  const [all, setAll] = useState(() => allIn(field, row));
  /** What is being typed, and in place of which one. It is a new one when that is past the last. */
  const [open, setOpen] = useState<{ at: number; text: string; was: string }>(
    () =>
      typed !== undefined
        ? { at: alone ? 0 : all.length, text: typed, was: '' }
        : alone
          ? { at: 0, text: all[0] ?? '', was: all[0] ?? '' }
          : { at: all.length === 0 ? 0 : -1, text: '', was: '' },
  );
  const [wrong, setIsWrong] = useState(false);
  const [sought, setSought] = useState('');
  const isOpen = open.at >= 0;
  const inPlace = isOpen && !alone && open.at < all.length;

  const say = (isWrong: boolean) => {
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

  /** All with what is typed among them, or nothing when that is no such thing. */
  const withTyped = (): string[] | undefined => {
    if (!isOpen || open.text === open.was) return all;
    const texts = (alone ? [open.text] : apart(open.text))
      .map((text) => cleaned(way, text))
      .filter((text) => text !== '');
    if (!texts.every((text) => isRight(way, text))) {
      say(true);

      return undefined;
    }

    return withThese(texts);
  };
  const withThese = (texts: string[]) =>
    [...all.slice(0, open.at), ...texts, ...all.slice(open.at + 1)].filter(
      (one, at, those) => those.indexOf(one) === at,
    );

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

  useMultiItemFieldDismiss({
    containerRef: list,
    onEscape: escape,
    onClickOutside: (event) => {
      const next = withTyped();
      if (next === undefined) {
        // What was pressed waits too, or it would close the box or send the form without this.
        event.preventDefault();
        event.stopImmediatePropagation();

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
  // A number without its country is read the way the reader's own country writes it.
  const country = new Intl.Locale(i18n.locale).region as
    | CountryCode
    | undefined;
  /** The box for a number keeps nothing but its digits, so several in one line would become one that is none. */
  const pasteNumbers = (event: ClipboardEvent) => {
    const texts = apart(event.clipboardData.getData('text'));
    if (alone || texts.length < 2) return;
    if (!texts.every((text) => isValidPhoneNumber(text, country))) return;
    event.preventDefault();
    event.stopPropagation();
    save(withThese(texts.map((text) => parsePhoneNumber(text, country).number)));
    close();
  };
  const input = (
    <MultiItemFieldInputRow
      spacing={compact}
      hasPadding={!inPlace && shown.length > 0}
      onSave={enter}
      errorMessage={wrong ? words.wrong : undefined}
    >
      {way === 'phone' ? (
        <div style={{ display: 'contents' }} onPasteCapture={pasteNumbers}>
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
        </div>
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
    <MultiItemFieldList
      ref={list}
      hasItems={shown.length > 0}
      shouldShowSearch={all.length > 3 && !isOpen}
      searchFilter={sought}
      onSearchFilterChange={setSought}
      footerInput={isOpen && !inPlace ? input : undefined}
      addButton={
        (!isOpen || inPlace) && !(alone && all.length > 0) ? (
          <MultiItemFieldAddButton
            label={words.add}
            onClick={() => {
              const next = withTyped();
              if (next === undefined) return;
              if (next !== all) save(next);
              setSought('');
              type(next.length);
            }}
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
            onEdit={() => type(at, value)}
            onSetAsPrimary={() => {
              close();
              save(moveArrayItem(all, { fromIndex: at, toIndex: 0 }));
            }}
            onDelete={() => {
              const next = all.filter((_, other) => other !== at);
              save(next);
              if (next.length > 0) close();
              else type(0);
            }}
          />
        ),
      )}
    </MultiItemFieldList>
  );
};
