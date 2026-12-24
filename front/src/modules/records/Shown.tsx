import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { type MouseEvent, useContext } from 'react';
import {
  type Choice,
  type Field,
  type Linked,
  type Links,
  type Money,
} from 'scope';
import { formatToShortNumber } from 'twenty-shared/utils';
import { OverflowingList } from 'twenty-ui/components/layout';
import { Chip, Tag } from 'twenty-ui/primitives/data-display';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { type ThemeColor } from 'twenty-ui/theme';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { dateLocaleState } from '@/localization/states/dateLocaleState';
import { formatDateISOStringToCustomUnicodeFormat } from '@/localization/utils/formatDateISOStringToCustomUnicodeFormat';
import { formatDateISOStringToDate } from '@/localization/utils/formatDateISOStringToDate';
import { formatDateISOStringToDateTime } from '@/localization/utils/formatDateISOStringToDateTime';
import { formatDateISOStringToRelativeDate } from '@/localization/utils/formatDateISOStringToRelativeDate';
import { getCurrencyLabel } from '@/localization/utils/getCurrencyLabel';
import { getCurrencyPrefix } from '@/localization/utils/getCurrencyPrefix';
import { RecordChip } from '@/object-record/components/RecordChip';
import { Contacts, wayOf } from '@/records/Contacts';
import { allIn, lookOf, type Row } from '@/records/values';
import { BooleanDisplay } from '@/ui/field/display/components/BooleanDisplay';
import { EllipsisDisplay } from '@/ui/field/display/components/internal/EllipsisDisplay/EllipsisDisplay';
import { TextDisplay } from '@/ui/field/display/components/TextDisplay/TextDisplay';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { type TriggerEventType } from '@/ui/navigation/types/TriggerEventType';
import { TimeZoneAbbreviation } from '@/ui/input/components/internal/date/components/TimeZoneAbbreviation';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { UserContext } from '@/users/contexts/UserContext';
import { word } from '~/areas/word';

export const wordOf = (choice: Choice) => word(choice.words ?? choice.is);

export const ChoiceTag = ({ choice }: { choice: Choice }) => (
  <Tag
    truncate={false}
    color={(choice.color as ThemeColor | null | undefined) ?? 'transparent'}
  >
    {wordOf(choice)}
  </Tag>
);

const Amount = ({ field, money }: { field: Field; money: Money }) => {
  const { i18n } = useLingui();
  const { formatNumber } = useNumberFormat();
  const { as, decimals } = lookOf(field);
  const { amount, currency } = money;
  const label = getCurrencyLabel({
    currencyCode: currency,
    locale: i18n.locale,
  });

  return (
    <EllipsisDisplay>
      <Tooltip
        content={label ? `${currency} - ${label}` : currency}
        delay={TooltipDelay.shortDelay}
        side="top"
        positionMethod="fixed"
      >
        <span>{getCurrencyPrefix(currency)}</span>
      </Tooltip>
      {as === undefined || as === 'short'
        ? formatToShortNumber(amount)
        : formatNumber(amount, { decimals })}
    </EllipsisDisplay>
  );
};

const Figure = ({ field, value }: { field: Field; value: number }) => {
  const { formatNumber } = useNumberFormat();
  const { as, decimals } = lookOf(field);

  return (
    <EllipsisDisplay>
      {as === 'percent'
        ? `${formatNumber(value * 100, { decimals })}%`
        : as === 'short'
          ? formatToShortNumber(value)
          : formatNumber(value, { decimals })}
    </EllipsisDisplay>
  );
};

const When = ({ field, value }: { field: Field; value: string }) => {
  const { dateFormat, timeFormat, timeZone } = useContext(UserContext);
  const { localeCatalog } = useAtomStateValue(dateLocaleState);
  const { as, pattern } = lookOf(field);
  // A date has no zone, so it is the same day wherever one is.
  const here = {
    date: value,
    timeZone: field.type === 'date' ? 'UTC' : timeZone,
    dateFormat,
    localeCatalog,
  };

  return (
    <EllipsisDisplay>
      {as === 'relative'
        ? formatDateISOStringToRelativeDate({
            isoDate: value,
            timeZone,
            localeCatalog,
            isDayMaximumPrecision: field.type === 'date',
          })
        : pattern !== undefined
          ? formatDateISOStringToCustomUnicodeFormat({
              ...here,
              dateFormat: pattern,
            })
          : field.type === 'date'
            ? formatDateISOStringToDate(here)
            : formatDateISOStringToDateTime({ ...here, timeFormat })}
      {field.type === 'time' && as !== 'relative' && (
        <>
          {' '}
          <TimeZoneAbbreviation instant={value} />
        </>
      )}
    </EllipsisDisplay>
  );
};

export type ShownProps = {
  field: Field;
  row: Row | null | undefined;
  /** How many lines of a text there is room for. */
  lines?: number;
  /** Whether the pointer or the keyboard is on it, so that it says how much more there is. */
  focused?: boolean;
  /** A link is only its name, for a place where a click means something else. */
  still?: boolean;
  trigger?: TriggerEventType;
  onLink?: (event: MouseEvent) => void;
};

/** What a record has in a field, the way it is read. Nothing is shown of what is empty or closed. */
export const Shown = ({
  field,
  row,
  lines,
  focused,
  still,
  trigger,
  onLink,
}: ShownProps) => {
  const value = row?.[field.name];
  const look = lookOf(field);
  const way = wayOf(field);

  if (way !== undefined) {
    return (
      <Contacts
        way={way}
        all={allIn(field, row)}
        copies={look.copies}
        counted={focused}
      />
    );
  }
  if (value === undefined || value === null || value === '') return null;

  switch (field.type) {
    case 'text':
    case 'email':
    case 'phone':
    case 'web':
    case 'id':
      return (
        <TextDisplay
          text={String(value)}
          displayedMaxRows={lines ?? look.lines}
        />
      );
    case 'prose':
      return (
        <TextDisplay
          text={
            String(value)
              .split('\n')
              .find((line) => line.trim() !== '') ?? ''
          }
        />
      );
    case 'money':
      return <Amount field={field} money={value as Money} />;
    case 'number':
      return <Figure field={field} value={Number(value)} />;
    case 'flag':
      return <BooleanDisplay value={value as boolean} />;
    case 'date':
    case 'time':
      return <When field={field} value={String(value)} />;
    case 'choice': {
      const choice = field.choices?.find(({ is }) => is === value);

      return <ChoiceTag choice={choice ?? { is: String(value) }} />;
    }
    case 'choices':
    case 'emails':
    case 'phones': {
      const all = value as string[];

      return (
        <OverflowingList overflowLabel={t`Show all items`}>
          {field.choices
            ? field.choices
                .filter(({ is }) => all.includes(is))
                .map((choice) => <ChoiceTag key={choice.is} choice={choice} />)
            : all.map((one) => (
                <Chip key={one} variant="soft">
                  {one}
                </Chip>
              ))}
        </OverflowingList>
      );
    }
    case 'link':
    case 'any': {
      const { id, name, kind = field.links } = value as Linked;

      return (
        <RecordChip
          objectNameSingular={kind ?? ''}
          record={{ id, name: name ?? '', __typename: kind ?? '' }}
          forceDisableClick={still}
          triggerEvent={trigger}
          onClick={onLink}
        />
      );
    }
    case 'links': {
      const { count, first } = value as Links;

      return (
        <OverflowingList overflowLabel={t`Show all items`}>
          {[
            ...first.map(({ id, name, kind = field.links }) => (
              <RecordChip
                key={id}
                objectNameSingular={kind ?? ''}
                record={{ id, name: name ?? '', __typename: kind ?? '' }}
                forceDisableClick={still}
                triggerEvent={trigger}
              />
            )),
            ...(count > first.length
              ? [<Chip key="more">{`+${count - first.length}`}</Chip>]
              : []),
          ]}
        </OverflowingList>
      );
    }
    case 'data':
      return <EllipsisDisplay>{JSON.stringify(value)}</EllipsisDisplay>;
    case 'secret':
      return (
        <EllipsisDisplay>{value === true ? '••••••••' : ''}</EllipsisDisplay>
      );
  }
};
