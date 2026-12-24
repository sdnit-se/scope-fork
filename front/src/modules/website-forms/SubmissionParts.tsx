import { selector } from './websiteFormsStyles';
import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import {
  type WebsiteSubmission,
  type WebsiteSubmissionsPage,
} from 'twenty-shared/types';
import { Tag } from 'twenty-ui/primitives';

export const senderName = (item: WebsiteSubmission) =>
  item.name || item.email || item.person?.name || t`Unknown sender`;
export const formName = (item: WebsiteSubmission) =>
  item.form?.name || item.sourceFormId;

export const SubmissionStatus = ({ item }: { item: WebsiteSubmission }) => {
  if (item.triageState === 'spam') return <Tag color="red">{t`Spam`}</Tag>;
  if (item.triageState === 'handled')
    return (
      <Tag color="green">
        {t({ message: 'Done', context: 'Website forms' })}
      </Tag>
    );
  if (item.state === 'held') return <Tag color="amber">{t`Needs review`}</Tag>;
  return <Tag color="sky">{t`To handle`}</Tag>;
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
  members: WebsiteSubmissionsPage['members'];
  value: string | null;
  label: string;
  disabled: boolean;
  clearable?: boolean;
  onSelect: (id: string) => void;
};
export const MemberSelect = ({
  members,
  value,
  label,
  disabled,
  clearable,
  onSelect,
}: MemberSelectProps) => (
  <span className={selector}>
    <select
      aria-label={label}
      value={value ?? ''}
      disabled={disabled}
      onChange={(event) => onSelect(event.target.value)}
    >
      <option value="" disabled={!clearable}>
        {clearable ? t`Unassigned` : t`Assign`}
      </option>
      {members.map((member) => (
        <option key={member.id} value={member.id}>
          {member.name || member.email}
        </option>
      ))}
    </select>
  </span>
);
