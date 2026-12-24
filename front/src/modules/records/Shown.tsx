import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { type MouseEvent } from 'react';
import {
  type Choice,
  type Field,
  type Linked,
  type Links,
  type Money,
} from 'scope';
import { OverflowingList } from 'twenty-ui/components/layout';
import { Chip, Tag } from 'twenty-ui/primitives/data-display';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { type ThemeColor } from 'twenty-ui/theme';

import { plain } from '@/activities/plain';
import { getCurrencyLabel } from '@/localization/utils/getCurrencyLabel';
import { getCurrencyPrefix } from '@/localization/utils/getCurrencyPrefix';
import { RecordChip } from '@/object-record/components/RecordChip';
import { Contacts, wayOf } from '@/records/Contacts';
import {
  allIn,
  lookOf,
  type Row,
  valueOf,
} from '@/records/values';
import { useWritten } from '@/records/written';
import { BooleanDisplay } from '@/ui/field/display/components/BooleanDisplay';
import { EllipsisDisplay } from '@/ui/field/display/components/internal/EllipsisDisplay/EllipsisDisplay';
import { TextDisplay } from '@/ui/field/display/components/TextDisplay/TextDisplay';
import { TooltipDelay } from '@/ui/layout/tooltip/constants/TooltipDelay';
import { type TriggerEventType } from '@/ui/navigation/types/TriggerEventType';
import { TimeZoneAbbreviation } from '@/ui/input/components/internal/date/components/TimeZoneAbbreviation';
import { through, word } from '~/areas/word';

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
  const written = useWritten();
  const { currency } = money;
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
      {written(field, money)}
    </EllipsisDisplay>
  );
};

const Figure = ({ field, value }: { field: Field; value: number | string }) => {
  const written = useWritten();

  return (
    <EllipsisDisplay>
      {written(field, value)}
      {field.type === 'time' && lookOf(field).as !== 'relative' && (
        <>
          {' '}
          <TimeZoneAbbreviation instant={String(value)} />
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
  const value = valueOf(field, row);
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
  if (value === undefined || value === null || value === '') {
    const via = look.more && row?.[look.more];

    return via ? (
      <EllipsisDisplay>{through(String(via))}</EllipsisDisplay>
    ) : null;
  }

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
      // More than this no cell has room for.
      return (
        <TextDisplay text={plain(String(value).slice(0, 2000)).join(' ')} />
      );
    case 'money':
      return <Amount field={field} money={value as Money} />;
    case 'flag':
      return <BooleanDisplay value={value as boolean} />;
    case 'number':
    case 'date':
    case 'time':
      return <Figure field={field} value={value as number | string} />;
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
