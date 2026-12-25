import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { type Id, Refused, scope, sentence, useFind, useTotal } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconTargetArrow } from 'twenty-ui/icon';
import { Button, Tag } from 'twenty-ui/primitives';

import { word } from '~/areas/word';
import {
  formName,
  MemberSelect,
  ReceivedTime,
  senderName,
  SubmissionStatus,
} from './SubmissionParts';
import { type Submission, useSubmission } from './useSubmissions';
import { actions, context, detail, warning } from './websiteFormsStyles';

const record = (objectNameSingular: string, objectRecordId: Id) =>
  getAppPath(AppPath.RecordShowPage, { objectNameSingular, objectRecordId });

/** What has a place of its own on the page. */
const PLACED =
  /^(name|firstname|lastname|email|company|phone|event|message|newsletterOptIn)$/i;

const written = (value: unknown): string => {
  if (typeof value === 'boolean') return value ? t`Yes` : t`No`;
  if (Array.isArray(value)) return value.map(written).join(', ');
  return typeof value === 'string' ? value : JSON.stringify(value);
};

const SubmittedFields = ({ item }: { item: Submission }) => {
  const said = Object.entries((item.said ?? {}) as Record<string, unknown>);
  const lines: [string, string | null][] = [
    [t`Phone`, item.phone],
    [t`Company`, item.company],
    [t`Event`, item.event],
  ];
  return (
    <dl>
      {lines.map(
        ([label, value]) =>
          value && (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ),
      )}
      {item.page && (
        <>
          <dt>{t`Source page`}</dt>
          <dd>
            {/^https?:\/\//i.test(item.page) ? (
              <a href={item.page} target="_blank" rel="noreferrer">
                {item.page}
              </a>
            ) : (
              item.page
            )}
          </dd>
        </>
      )}
      <dt>{t`Newsletter opt-in`}</dt>
      <dd>{written(item.agreed ?? false)}</dd>
      {said
        .filter(([name]) => !PLACED.test(name))
        .map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{written(value)}</dd>
          </div>
        ))}
    </dl>
  );
};

type Does = (work: () => Promise<unknown>) => void;

/** Who it is from, and a company to connect them with when they wrote one that is here. */
const Contact = ({ item, id, does }: { item: Submission; id: Id; does: Does }) => {
  const person = useFind('person', {
    fields: ['known_as', 'company', 'made_at'],
    where: { field: 'id', is: id },
  })?.[0];
  const deals = useTotal({
    kind: 'deal',
    where: {
      all: [
        { field: 'contact', is: id },
        { field: 'stage', not: ['won', 'lost'] },
      ],
    },
  });
  const typed = person && !person.company ? item.company : null;
  const companies = useFind('company', {
    fields: ['name'],
    where: typed ? { field: 'name', has: typed } : { field: 'id', is: [] },
    limit: 3,
  });
  if (!person) return null;
  return (
    <>
      <strong>
        {person.known_as?.includes('customer')
          ? t`Customer`
          : (person.made_at ?? '') >= (item.received ?? '')
            ? t`New contact`
            : t`Existing contact`}
      </strong>
      {person.company && (
        <Link to={record('company', person.company.id)}>
          {person.company.name}
        </Link>
      )}
      {companies?.map((company) => {
        const name = company.name;
        return (
          <Button
            key={company.id}
            size="sm"
            onClick={() =>
              does(() =>
                scope.set(
                  'person',
                  id,
                  { company: company.id },
                  { company: null },
                ),
              )
            }
          >
            {name !== null && t`Works at ${name}`}
          </Button>
        );
      })}
      {deals && (
        <span>
          {t`Open deals`} · {Number(deals[0]?.count ?? 0)}
        </span>
      )}
    </>
  );
};

/** Several share the address, or nobody has it, so somebody says who it is. */
const WhoIsIt = ({ item, does }: { item: Submission; does: Does }) => {
  const people = useFind('person', {
    fields: ['name', 'company'],
    where: item.email
      ? {
          any: [
            { field: 'email', is: item.email },
            { field: 'more_emails', is: [item.email] },
          ],
        }
      : { field: 'id', is: [] },
    limit: 10,
  });
  const choose = (person: Id) =>
    scope.set('submission', item.id, { person }, { person: null });
  const makeWith = async (phone: string | null) => {
    const person = crypto.randomUUID();
    const [given, ...rest] = (item.sender ?? '').split(' ');
    const named = !(item.sender ?? '@').includes('@');
    await scope.change([
      {
        kind: 'person',
        id: person,
        make: true,
        set: {
          email: item.email,
          phone,
          ...(named && { given, family: rest.join(' ') || null }),
        },
      },
      {
        kind: 'submission',
        id: item.id,
        set: { person },
        from: { person: null },
      },
    ]);
  };
  // What was written there may be no number, or say more than one. It still stands in the form.
  const make = () =>
    makeWith(item.phone).catch((error: unknown) => {
      if (error instanceof Refused && error.refusal.field === 'phone')
        return makeWith(null);
      throw error;
    });
  if (!people || !item.email) return <strong>{t`New contact`}</strong>;
  return (
    <>
      <strong>{people.length ? t`Who is it?` : t`New contact`}</strong>
      {people.map(({ id, name, company }) => (
        <Button key={id} size="sm" onClick={() => does(() => choose(id))}>
          {[name, company?.name].filter(Boolean).join(' · ')}
        </Button>
      ))}
      {!people.length && (
        <Button size="sm" onClick={() => does(make)}>{t`Make a contact`}</Button>
      )}
    </>
  );
};

/** One that somebody has only the id of. */
export const SubmissionById = ({
  id,
  onDone,
}: {
  id: Id;
  onDone?: () => void;
}) => {
  const submission = useSubmission(id);
  return (
    submission && (
      <SubmissionDetailPanel submission={submission} onDone={onDone} />
    )
  );
};

export type SubmissionDetailPanelProps = {
  submission: Submission;
  /** Called with the submission once something was done with it. */
  onDone?: () => void;
};

export const SubmissionDetailPanel = ({
  submission: item,
  onDone,
}: SubmissionDetailPanelProps) => {
  const [busy, setBusy] = useState(false);
  const [sorry, setSorry] = useState('');
  const { person, deal, state } = item;
  const task = useFind('task', {
    fields: ['owner'],
    where: { field: 'id', is: item.task?.id ?? [] },
  })?.[0];
  const form = useFind('form', {
    fields: ['owner'],
    where: { field: 'id', is: item.form?.id ?? [] },
  })?.[0];
  const owner = task?.owner?.name || form?.owner?.name;
  const spam = state === 'spam';
  const sorting = state === 'new';

  const does: Does = (work) => {
    if (busy) return;
    setBusy(true);
    setSorry('');
    void work()
      .then(onDone, (error: unknown) => setSorry(sentence(error)))
      .finally(() => setBusy(false));
  };
  /** Back to new it is made sense of once more, or only opened when that has been done. */
  const put = (next: 'new' | 'done' | 'spam') => () =>
    does(() => scope.set('submission', item.id, { state: next }, { state }));

  return (
    <article className={detail} aria-busy={busy || sorting}>
      <header>
        <div>
          <Tag color="gray">{formName(item)}</Tag>
          <SubmissionStatus state={state} />
        </div>
        <h2>{senderName(item)}</h2>
        <div>
          {item.email !== item.sender && item.email && (
            <span>{item.email}</span>
          )}
          {item.company && <span>{item.company}</span>}
        </div>
        <ReceivedTime value={item.received ?? ''} exact />
      </header>
      <div className={context}>
        {person ? (
          <Contact item={item} id={person.id} does={does} />
        ) : (
          <WhoIsIt item={item} does={does} />
        )}
        {owner && (
          <span>
            {t`Follow-up owner`} · {owner}
          </span>
        )}
        {deal && <Link to={record('deal', deal.id)}>{deal.name}</Link>}
      </div>
      {state === 'held' && (
        <div className={warning}>
          {word(item.why ?? '')}
          <Button
            size="sm"
            disabled={busy}
            onClick={put('new')}
          >{t`Try again`}</Button>
        </div>
      )}
      {item.message && <p>{item.message}</p>}
      {item.said !== null && <SubmittedFields item={item} />}
      {sorry && (
        <div role="alert" className={warning}>
          {sorry}
        </div>
      )}
      <div className={actions}>
        {!spam && (
          <>
            <label>
              {task?.owner && t`Assign`}
              <MemberSelect
                label={t`Assign`}
                value={task?.owner?.id ?? null}
                disabled={busy || sorting}
                onSelect={(to) =>
                  does(() =>
                    scope.act('form.assign', { submission: item.id, to }),
                  )
                }
              />
            </label>
            {!deal && (
              <Button
                startIcon={<IconTargetArrow />}
                disabled={busy || sorting || !person}
                onClick={() =>
                  does(() => scope.act('form.deal', { submission: item.id }))
                }
              >{t`Create deal`}</Button>
            )}
            <Button
              color="accent"
              variant="solid"
              disabled={busy || sorting}
              onClick={put(state === 'done' ? 'new' : 'done')}
            >
              {state === 'done' ? t`Reopen` : t`Mark done`}
            </Button>
          </>
        )}
        {deal && (
          <Link to={record('deal', deal.id)}>{t`Open deal`}</Link>
        )}
        {person && (
          <Link to={record('person', person.id)}>{t`Open contact`}</Link>
        )}
        {!item.caught && (
          <Button
            variant="ghost"
            disabled={busy || sorting}
            onClick={put(spam ? 'new' : 'spam')}
          >
            {spam ? t`Restore` : t`Dismiss as spam`}
          </Button>
        )}
      </div>
    </article>
  );
};
