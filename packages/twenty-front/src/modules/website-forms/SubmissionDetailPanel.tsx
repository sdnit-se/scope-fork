import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AppPath,
  type WebsiteSubmission,
  type WebsiteSubmissionsPage,
} from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconTargetArrow } from 'twenty-ui/icon';
import { Button, Tag } from 'twenty-ui/primitives';
import {
  formName,
  MemberSelect,
  ReceivedTime,
  senderName,
  SubmissionStatus,
} from './SubmissionParts';
import { websiteFormsApi } from './websiteFormsApi';
import { detail, actions, context, warning } from './websiteFormsStyles';

const record = (objectNameSingular: string, objectRecordId: string) =>
  getAppPath(AppPath.RecordShowPage, { objectNameSingular, objectRecordId });

const heldReason = (reason: string | null) => {
  if (reason?.startsWith('invalid-fields'))
    return t`Some answers are missing or invalid. Check the submitted fields.`;
  switch (reason) {
    case 'form-not-active':
      return t`The form is inactive. Activate it before retrying.`;
    case 'unknown-form':
      return t`No matching form was found. Check the form ID.`;
    case 'ambiguous-form-configuration':
      return t`Several forms share this ID. Check the form settings.`;
    case 'sales-stage-missing-or-not-open':
      return t`Choose an open sales stage in the form settings.`;
    default:
      return t`Check the form settings before trying again.`;
  }
};

const yesNo = (value: boolean) => (value ? t`Yes` : t`No`);
const SubmittedFields = ({ item }: { item: WebsiteSubmission }) => {
  const page = item.pageUrl;
  const extra = item.fields.filter(
    (field) =>
      !/^(name|firstname|lastname|email|company|phone|event|message|newsletterOptIn)$/i.test(
        field.name,
      ),
  );
  return (
    <dl>
      {item.phone && (
        <>
          <dt>{t`Phone`}</dt>
          <dd>{item.phone}</dd>
        </>
      )}
      {item.company && (
        <>
          <dt>{t`Company`}</dt>
          <dd>{item.company}</dd>
        </>
      )}
      {item.eventName && (
        <>
          <dt>{t({ message: 'Event', context: 'Website forms' })}</dt>
          <dd>{item.eventName}</dd>
        </>
      )}
      {page && (
        <>
          <dt>{t`Source page`}</dt>
          <dd>
            {/^https?:\/\//i.test(page) ? (
              <a href={page} target="_blank" rel="noreferrer">
                {page}
              </a>
            ) : (
              page
            )}
          </dd>
        </>
      )}
      <dt>{t`Newsletter opt-in`}</dt>
      <dd>{yesNo(item.newsletterOptIn)}</dd>
      {extra.map(({ name, value }) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            {typeof value === 'boolean'
              ? yesNo(value)
              : Array.isArray(value)
                ? value.join(', ')
                : value}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export type SubmissionDetailPanelProps = {
  submission: WebsiteSubmission;
  members: WebsiteSubmissionsPage['members'];
  onChange: (submission: WebsiteSubmission) => void;
  onRequeue: (submission: WebsiteSubmission) => void;
  onError?: (submission: WebsiteSubmission, message?: string) => void;
};

export const SubmissionDetailPanel = ({
  submission: item,
  members,
  onChange,
  onRequeue,
  onError,
}: SubmissionDetailPanelProps) => {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { person, task, opportunity } = item;
  const spam = item.triageState === 'spam';
  const pending = item.state === 'pending';
  const handled = item.triageState === 'handled';
  const owner =
    task?.assigneeName ||
    members.find((member) => member.id === item.form?.followUpOwnerId)?.name;

  const run = async (
    action: 'triage' | 'assign' | 'deal' | 'requeue',
    body: object = {},
  ) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      if (action === 'requeue') {
        await websiteFormsApi.requeue(item.id);
        onRequeue(item);
      } else {
        const result = await websiteFormsApi.change(item.id, action, body);
        onChange(result.submission);
      }
    } catch {
      if (onError) onError(item);
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={detail} aria-busy={busy}>
      <header>
        <div>
          <Tag color="gray">{formName(item)}</Tag>
          <SubmissionStatus item={item} />
        </div>
        <h2>{senderName(item)}</h2>
        <div>
          {item.name && item.email && <span>{item.email}</span>}
          {item.company && <span>{item.company}</span>}
        </div>
        <ReceivedTime value={item.receivedAt} exact />
      </header>
      <div className={context}>
        {person ? (
          <>
            <strong>
              {person.contactTypes.includes('CUSTOMER')
                ? t`Customer`
                : item.resolution === 'created'
                  ? t`New contact`
                  : t`Existing contact`}
            </strong>
            {person.companyId && (
              <Link to={record('company', person.companyId)}>
                {person.companyName}
              </Link>
            )}
            {person.openOpportunityCount !== null && (
              <span>
                {t`Open deals`} · {person.openOpportunityCount}
              </span>
            )}
          </>
        ) : (
          !item.personId && <strong>{t`New contact`}</strong>
        )}
        {owner && (
          <span>
            {t`Follow-up owner`} · {owner}
          </span>
        )}
        {opportunity && (
          <Link to={record('opportunity', opportunity.id)}>
            {opportunity.name}
          </Link>
        )}
      </div>
      {item.state === 'held' && !spam && (
        <div className={warning}>
          {heldReason(item.reason)}
          <Button
            size="sm"
            disabled={busy}
            onClick={() => void run('requeue')}
          >{t`Try again`}</Button>
        </div>
      )}
      {item.message && <p>{item.message}</p>}
      <SubmittedFields item={item} />
      {failed && (
        <div
          role="alert"
          className={warning}
        >{t`Could not save your change. Check your permissions and try again.`}</div>
      )}
      <div className={actions}>
        {!spam && (
          <>
            <label>
              {task?.assigneeId && t`Assign`}
              <MemberSelect
                members={members}
                label={t`Assign`}
                value={task?.assigneeId ?? null}
                disabled={busy || pending || !members.length}
                onSelect={(assigneeId) => void run('assign', { assigneeId })}
              />
            </label>
            {!item.opportunityId && (
              <Button
                startIcon={<IconTargetArrow />}
                disabled={busy || pending || !person}
                onClick={() => void run('deal')}
              >{t`Create deal`}</Button>
            )}
            <Button
              color="accent"
              variant="solid"
              disabled={busy}
              onClick={() =>
                void run('triage', {
                  triageState: handled ? 'open' : 'handled',
                })
              }
            >
              {handled ? t`Reopen` : t`Mark done`}
            </Button>
          </>
        )}
        {opportunity && (
          <Link to={record('opportunity', opportunity.id)}>{t`Open deal`}</Link>
        )}
        {person && (
          <Link to={record('person', person.id)}>{t`Open contact`}</Link>
        )}
        {item.state !== 'spam' && (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              void run('triage', { triageState: spam ? 'open' : 'spam' })
            }
          >
            {spam ? t`Restore` : t`Dismiss as spam`}
          </Button>
        )}
      </div>
    </article>
  );
};
