import { t } from '@lingui/core/macro';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { type Id, type Row, scope, sentence, useAnswer, useFind } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconDownload, IconPaperclip } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { Composer } from '~/areas/mailbox/Composer';
import { inGmail, moment, type Thread, written } from '~/areas/mailbox/mail';
import { State } from '~/areas/mailbox/State';
import { word } from '~/areas/word';

const ORIGINAL = 'message/rfc822';

const Contact = ({ thread }: { thread: Thread }) => {
  const [sorry, setSorry] = useState<string>();
  const person = useFind('person', {
    fields: ['name', 'title', 'company'],
    where: { field: 'id', is: thread.person?.id ?? [] },
  })?.[0];
  const company = useFind('company', {
    fields: ['name', 'owner'],
    where: { field: 'id', is: person?.company?.id ?? [] },
  })?.[0];
  if (!thread.address) return null;
  const add = () => {
    const name = thread.who === thread.address ? '' : (thread.who ?? '');
    const [given, ...family] = name.split(' ');
    scope
      .make('person', {
        given,
        family: family.join(' '),
        email: thread.address,
      })
      .then(
        () => setSorry(undefined),
        (e) => setSorry(word(sentence(e))),
      );
  };

  return (
    <details open>
      <summary>
        {person?.name || thread.who} <span>{thread.address}</span>
      </summary>
      {thread.person ? (
        <dl>
          {person?.title && (
            <>
              <dt>{t`Role`}</dt>
              <dd>{person.title}</dd>
            </>
          )}
          {person?.company && (
            <>
              <dt>{t`Company`}</dt>
              <dd>{person.company.name}</dd>
            </>
          )}
          {company?.owner && (
            <>
              <dt>{t`Account owner`}</dt>
              <dd>{company.owner.name}</dd>
            </>
          )}
          <dd>
            <Link
              to={getAppPath(AppPath.RecordShowPage, {
                objectNameSingular: 'person',
                objectRecordId: thread.person.id,
              })}
            >{t`Open contact`}</Link>
          </dd>
        </dl>
      ) : (
        <div>
          <span>{t`Not a contact`}</span>
          <Button size="sm" onClick={add}>{t`Add contact`}</Button>
          {sorry && <span role="alert">{sorry}</span>}
        </div>
      )}
    </details>
  );
};

type Mail = Row<
  'message',
  | 'message_id'
  | 'direction'
  | 'at'
  | 'made_at'
  | 'sender'
  | 'sender_name'
  | 'answer_to'
  | 'answer_name'
  | 'others'
  | 'body'
  | 'quoted'
  | 'left_out'
  | 'reply'
>;
type Reply = Row<
  'reply',
  | 'body'
  | 'recipient'
  | 'copies'
  | 'sender'
  | 'sender_name'
  | 'state'
  | 'made_at'
  | 'made_by'
>;
export type Other = { address: string; name: string };
const othersIn = ({ others }: Mail) => (others ?? []) as Other[];

type Kept = Row<'file', 'name' | 'type'>[];

const Files = ({ files }: { files: Kept }) =>
  files
    .filter(({ type }) => type !== ORIGINAL)
    .map(({ id, name }) => (
      <a key={id} href={`/file/${id}`} target="_blank" rel="noreferrer">
        <IconPaperclip size={14} /> {name}
      </a>
    ));

const Message = ({ one, files }: { one: Mail; files: Kept }) => {
  const [whole, setWhole] = useState(false);
  const me = useAtomStateValue(currentWorkspaceMemberState)?.userEmail;
  const ours = one.direction === 'sent' || !!one.reply;
  const gmail = me && inGmail(one.message_id ?? '', me);
  const others = othersIn(one);

  return (
    <li data-ours={ours}>
      <header>
        <strong>
          {ours
            ? written(one.sender ?? '', one.sender_name)
            : written(
                one.answer_to ?? one.sender ?? '',
                one.answer_name ?? one.sender_name,
              )}
        </strong>
        <span>
          {gmail && (
            <a
              href={gmail}
              target="_blank"
              rel="noopener noreferrer"
            >{t`Original in Gmail`}</a>
          )}
          {files
            .filter(({ type }) => type === ORIGINAL)
            .map(({ id }) => (
              <a
                key={id}
                href={`/file/${id}?save=1`}
                aria-label={t`Download the original`}
                title={t`Download the original`}
              >
                <IconDownload size={14} />
              </a>
            ))}
          {one.at && <time dateTime={one.at}>{moment(one.at)}</time>}
        </span>
      </header>
      {others.length > 0 && !ours && (
        <small>
          {t`Also to`}{' '}
          {others.map(({ address, name }) => written(address, name)).join(', ')}
        </small>
      )}
      <p>{one.body}</p>
      {one.quoted && (
        <>
          <button
            type="button"
            aria-expanded={whole}
            aria-label={t`What it quotes`}
            onClick={() => setWhole(!whole)}
          >
            ···
          </button>
          {whole && <blockquote>{one.quoted}</blockquote>}
        </>
      )}
      <Files files={files} />
      {!!one.left_out?.length && (
        <small>{t`Too large to be kept here: ${one.left_out.join(', ')}. The original in Gmail has all of it.`}</small>
      )}
    </li>
  );
};

const Written = ({ one, files }: { one: Reply; files: Kept }) => {
  const [sorry, setSorry] = useState<string>();
  const to = [one.recipient, ...(one.copies ?? [])].join(', ');
  const settle = (arrived: boolean) =>
    scope.act('reply.settle', { reply: one.id, arrived }).then(
      () => setSorry(undefined),
      (e) => setSorry(word(sentence(e))),
    );
  const said: Record<string, string> = {
    waiting: t`Sending to ${to}`,
    sending: t`Sending to ${to}`,
    sent: t`Sent to ${to}`,
    held: t`Not sent.`,
    stopped: t`Not sent.`,
    unsure: t`It is unclear whether this reached ${to}. If it did, a copy of it is in the group's mail.`,
  };

  return (
    <li data-ours>
      <header>
        <strong>{written(one.sender ?? '', one.sender_name)}</strong>
        <span>
          {one.made_by?.name}
          {one.made_at && (
            <time dateTime={one.made_at}>{moment(one.made_at)}</time>
          )}
        </span>
      </header>
      <p>{one.body}</p>
      <Files files={files} />
      <small role="status">{said[one.state ?? ''] ?? one.state}</small>
      {one.state === 'unsure' && (
        <div>
          <Button
            size="sm"
            onClick={() => settle(true)}
          >{t`It was sent`}</Button>
          <Button
            size="sm"
            onClick={() => settle(false)}
          >{t`It was not, send it again`}</Button>
          {sorry && <span role="alert">{sorry}</span>}
        </div>
      )}
    </li>
  );
};

/** One conversation, and what can be done with it. */
export const Reader = ({ id, onBack }: { id: Id; onBack: () => void }) => {
  const [sorry, setSorry] = useState<string>();
  const { answer, sorry: lost } = useAnswer(
    () =>
      scope.find('thread', {
        fields: [
          'subject',
          'state',
          'who',
          'address',
          'person',
          'words',
          'latest',
        ],
        where: { field: 'id', is: id },
      }),
    id,
  );
  const thread = answer?.rows[0];
  const messages = useFind('message', {
    fields: [
      'message_id',
      'direction',
      'at',
      'made_at',
      'sender',
      'sender_name',
      'answer_to',
      'answer_name',
      'others',
      'body',
      'quoted',
      'left_out',
      'reply',
    ],
    where: { field: 'thread', is: id },
    order: ['made_at'],
    limit: 500,
  });
  const replies = useFind('reply', {
    fields: [
      'body',
      'recipient',
      'copies',
      'sender',
      'sender_name',
      'state',
      'made_at',
      'made_by',
    ],
    where: { field: 'thread', is: id },
    order: ['made_at'],
    limit: 500,
  });
  const files = useFind('file', {
    fields: ['name', 'type', 'on'],
    where: {
      field: 'on',
      is: [...(messages ?? []), ...(replies ?? [])].map((one) => one.id),
    },
    order: ['made_at', 'name'],
    limit: 2000,
  });
  const latest = useRef<HTMLOListElement>(null);
  const isHere = !!thread && !!messages && !!replies;
  // Somebody comes for what was written last.
  // It gives back a promise in newer browsers, which React would call as what is done when the page is left.
  useEffect(() => {
    latest.current?.lastElementChild?.scrollIntoView?.({ block: 'nearest' });
  }, [isHere]);
  if (lost) return <p role="alert">{lost}</p>;
  if (!answer || !messages || !replies) return null;
  if (!thread) return <p>{t`This conversation is gone.`}</p>;

  const filesOn = (id: Id) => files?.filter(({ on }) => on?.id === id) ?? [];
  // The copy of a reply says the same as the reply, which also says how it went.
  const all = [
    ...messages
      .filter(({ reply }) => !reply)
      .map((one) => ({
        at: one.made_at ?? '',
        shown: <Message key={one.id} one={one} files={filesOn(one.id)} />,
      })),
    ...replies.map((one) => ({
      at: one.made_at ?? '',
      shown: <Written key={one.id} one={one} files={filesOn(one.id)} />,
    })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const answered = messages.findLast(
    ({ direction, reply, answer_to }) =>
      direction === 'received' && !reply && answer_to,
  );

  // What stands here is what is done. By the clock, a mail that nobody has seen yet could be done too.
  const mark = (done: boolean) =>
    scope.set('thread', id, { done_at: done ? thread.latest : null }).then(
      () => setSorry(undefined),
      (e) => setSorry(word(sentence(e))),
    );
  const actions = (
    <>
      {thread.state === 'needs_reply' && (
        <Button onClick={() => mark(true)}>{t`Mark done`}</Button>
      )}
      {thread.state === 'done' && (
        <Button onClick={() => mark(false)}>{t`Reopen`}</Button>
      )}
      {sorry && <span role="alert">{sorry}</span>}
    </>
  );

  return (
    <article>
      <Button
        variant="ghost"
        data-back
        onClick={onBack}
      >{t`Back to conversations`}</Button>
      <header>
        <h2>{thread.subject || t`(no subject)`}</h2>
        <State of={thread.state} />
      </header>
      <Contact thread={thread} />
      <ol ref={latest}>{all.map(({ shown }) => shown)}</ol>
      {answered ? (
        <Composer
          thread={id}
          to={written(answered.answer_to ?? '', answered.answer_name)}
          others={othersIn(answered)}
          busy={thread.state === 'sending' || thread.state === 'unsure'}
          actions={actions}
        />
      ) : (
        <div>{actions}</div>
      )}
    </article>
  );
};
