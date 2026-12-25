import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { scope, useAnswer, useTotal, type Where } from 'scope';
import { IconMail } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';
import { useDebounce } from 'use-debounce';

import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { clock, isView, type View, views } from '~/areas/mailbox/mail';
import { mailbox } from '~/areas/mailbox/mailboxStyles';
import { Reader } from '~/areas/mailbox/Reader';
import { State } from '~/areas/mailbox/State';

const PAGE = 50;

const MailboxPage = () => {
  const navigate = useNavigate();
  const { threadId } = useParams<{ threadId: string }>();
  const [params, setParams] = useSearchParams();
  const asked = params.get('view');
  const [words, setWords] = useState('');
  const [query] = useDebounce(words.trim(), 250);
  // Whoever looks for something does not know how it stands with it.
  const view = query ? 'all' : isView(asked) ? asked : 'needs_reply';
  const [limit, setLimit] = useState(PAGE);

  const tests: Where[] = [];
  if (views[view]) tests.push({ field: 'state', is: views[view] });
  for (const word of query.split(/\s+/).filter(Boolean))
    tests.push({ field: 'talk', has: word });
  const ask = {
    fields: ['subject', 'state', 'who', 'address', 'person', 'words', 'latest'],
    where: { all: tests },
    order: ['-latest'],
    limit: limit + 1,
  } as const;
  const { answer, sorry } = useAnswer(
    () =>
      scope.find('thread', {
        ...ask,
        fields: [...ask.fields],
        order: [...ask.order],
      }),
    JSON.stringify(ask),
  );
  const waiting = useTotal({
    kind: 'thread',
    where: { field: 'state', is: 'needs_reply' },
  })?.[0]?.count;
  const rows = answer?.rows.slice(0, limit);

  const open = (id?: string) =>
    void navigate({
      pathname: id ? `/mailbox/${id}` : '/mailbox',
      search: params.toString(),
    });
  const labels: Record<View, string> = {
    needs_reply: t`Needs reply`,
    all: t`All`,
    sent: t`Sent`,
    done: t`Done`,
  };
  const nothing: Record<View, string> = {
    needs_reply: t`Nothing needs a reply.`,
    all: t`No conversations yet.`,
    sent: t`Nothing sent yet.`,
    done: t`Nothing marked done.`,
  };

  return (
    <PageCardLayout
      header={
        <PageCardHeader icon={<IconMail size={18} />} title={t`Shared inbox`} />
      }
    >
      <PageTitle title={t`Shared inbox`} />
      <div className={mailbox} data-open={!!threadId}>
        <section aria-label={t`Conversations`}>
          <div>
            <div role="tablist" aria-label={t`Show`}>
              {(Object.keys(views) as View[]).map((one) => (
                <button
                  key={one}
                  type="button"
                  role="tab"
                  aria-selected={one === view}
                  onClick={() => {
                    setParams({ view: one }, { replace: true });
                    setWords('');
                    setLimit(PAGE);
                  }}
                >
                  {labels[one]}
                  {one === 'needs_reply' && !!waiting && (
                    <span> {`${waiting}`}</span>
                  )}
                </button>
              ))}
            </div>
            <input
              type="search"
              aria-label={t`Search conversations`}
              placeholder={t`Search`}
              value={words}
              onChange={(event) => setWords(event.target.value)}
            />
          </div>
          {sorry && <p role="alert">{sorry}</p>}
          {rows?.length === 0 && (
            <p>{query ? t`No conversations match.` : nothing[view]}</p>
          )}
          <ul>
            {rows?.map((row) => (
              <li key={row.id} data-row={row.id}>
                <button
                  type="button"
                  aria-current={row.id === threadId ? 'true' : undefined}
                  onClick={() => open(row.id)}
                >
                  <span>
                    <strong data-waits={row.state === 'needs_reply'}>
                      {row.who || t`Unknown sender`}
                    </strong>
                    {row.latest && (
                      <time dateTime={row.latest}>{clock(row.latest)}</time>
                    )}
                  </span>
                  <span>{row.subject || t`(no subject)`}</span>
                  <span>
                    <span>{row.words}</span>
                    {row.address && !row.person && <i>{t`Not a contact`}</i>}
                    {view !== 'needs_reply' && <State of={row.state} />}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {(answer?.rows.length ?? 0) > limit && (
            <Button
              variant="ghost"
              onClick={() => setLimit(limit + PAGE)}
            >{t`Show older`}</Button>
          )}
        </section>
        <section aria-label={t`Conversation`}>
          {threadId ? (
            <Reader key={threadId} id={threadId} onBack={() => open()} />
          ) : (
            !!rows?.length && <p>{t`Select a conversation`}</p>
          )}
        </section>
      </div>
    </PageCardLayout>
  );
};

export default MailboxPage;
