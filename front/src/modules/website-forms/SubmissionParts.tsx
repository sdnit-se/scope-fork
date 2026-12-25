import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { useEffect, useReducer } from 'react';
import { type Id } from 'scope';
import { Tag } from 'twenty-ui/primitives';

import { type Submission, useColleagues } from './useSubmissions';
import { selector } from './websiteFormsStyles';

export const senderName = (item: Pick<Submission, 'sender'>) =>
  item.sender || t`Unknown sender`;

export const formName = (item: Pick<Submission, 'form'>) =>
  item.form?.name || t`Unknown form`;

export const SubmissionStatus = ({ state }: Pick<Submission, 'state'>) => {
  switch (state) {
    case 'spam':
      return <Tag color="red">{t`Spam`}</Tag>;
    case 'done':
      return (
        <Tag color="green">
          {t`Done`}
        </Tag>
      );
    case 'held':
      return <Tag color="amber">{t`Needs review`}</Tag>;
    default:
      return <Tag color="sky">{t`To handle`}</Tag>;
  }
};

export const ReceivedTime = ({
  value,
  exact = false,
}: {
  value: string;
  exact?: boolean;
}) => {
  // What is due in half an hour is due in twenty minutes ten minutes later, on a page where nothing else happens.
  const [, drawAgain] = useReducer((turn: number) => turn + 1, 0);
  useEffect(() => {
    const timer = setInterval(drawAgain, 60_000);
    return () => clearInterval(timer);
  }, []);
  // A day without a time is that day where the reader is.
  const date = parseISO(value);
  const minutes = (date.getTime() - Date.now()) / 60000;
  // Tomorrow is the next day in the calendar, however many hours away.
  const [unit, count] =
    Math.abs(minutes) < 60
      ? (['minute', Math.round(minutes)] as const)
      : Math.abs(minutes) < 1440
        ? (['hour', Math.round(minutes / 60)] as const)
        : (['day', differenceInCalendarDays(date, new Date())] as const);
  const label = new Intl.RelativeTimeFormat(i18n.locale, {
    numeric: 'auto',
  }).format(count, unit);
  const timestamp = date.toLocaleString(i18n.locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return (
    <time dateTime={value} title={timestamp}>
      {label}
      {exact && ' · ' + timestamp}
    </time>
  );
};

type MemberSelectProps = {
  value: Id | null;
  label: string;
  disabled: boolean;
  clearable?: boolean;
  onSelect: (id: Id) => void;
};

export const MemberSelect = ({
  value,
  label,
  disabled,
  clearable,
  onSelect,
}: MemberSelectProps) => {
  const colleagues = useColleagues();
  return (
    <span className={selector}>
      <select
        aria-label={label}
        // Somebody who has left is not among them, and the browser would show the first who is.
        value={colleagues.some(({ id }) => id === value) ? (value ?? '') : ''}
        disabled={disabled || !colleagues.length}
        onChange={(event) => onSelect(event.target.value)}
      >
        <option value="" disabled={!clearable}>
          {clearable ? t`Unassigned` : t`Assign`}
        </option>
        {colleagues.map(({ id, name, email }) => (
          <option key={id} value={id}>
            {name || email}
          </option>
        ))}
      </select>
    </span>
  );
};
