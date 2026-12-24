import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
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
          {t({ message: 'Done', context: 'Website forms' })}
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
  const date = new Date(value);
  const minutes = (date.getTime() - Date.now()) / 60000;
  const [unit, scale] =
    Math.abs(minutes) < 60
      ? (['minute', 1] as const)
      : Math.abs(minutes) < 1440
        ? (['hour', 60] as const)
        : (['day', 1440] as const);
  const label = new Intl.RelativeTimeFormat(i18n.locale, {
    numeric: 'auto',
  }).format(Math.round(minutes / scale), unit);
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
        value={value ?? ''}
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
