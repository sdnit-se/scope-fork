import { t } from '@lingui/core/macro';
import { type ReactNode, useEffect, useId, useState } from 'react';
import {
  type Id,
  Refused,
  scope,
  sentence,
  useAnswer,
  useFind,
  type MailboxWrittenReply as WrittenReply,
} from 'scope';
import { IconPaperclip, IconX } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';

import { useAddFiles } from '~/areas/files/useAddFiles';
import { type Other } from '~/areas/mailbox/Reader';
import { written } from '~/areas/mailbox/mail';
import { asWritten, useDraft } from '~/areas/unsent';

type Draft = {
  text: string;
  from: string;
  also: string;
  /** What it was last sent as, for whoever never heard whether it went, with all that was written then and the files that went along. */
  reply: string;
  sent: string;
  files: string;
};

type ComposerProps = {
  thread: Id;
  to: string;
  others: Other[];
  /** Whether an earlier reply has no end yet. */
  busy: boolean;
  actions: ReactNode;
};

/** Writes a reply. It is looked at before it goes, and what was looked at is what goes. */
export const Composer = ({
  thread,
  to,
  others,
  busy,
  actions,
}: ComposerProps) => {
  const { answer } = useAnswer(
    () =>
      scope
        .act('reply.senders', {})
        .then(({ answer }) => ({ ...answer, rests: ['setting', 'member'] })),
    'senders',
  );
  const senders = answer?.senders ?? [];
  const [draft, write, letGo] = useDraft<Draft>(`reply of ${thread}`);
  const text = draft.text ?? '';
  const now = asWritten<Draft>(draft, 'reply', 'sent', 'files');
  // Whoever is not in the latest mail any more gets no answer to it.
  const also = (draft.also ?? '')
    .split(' ')
    .filter((address) => others.some((one) => one.address === address));
  // What somebody has put on the conversation themselves waits there for their reply, and goes with it.
  const files = useFind('file', {
    fields: ['name'],
    where: {
      all: [
        { field: 'on', is: thread },
        { field: 'made_by', is: 'me' },
        { field: 'type', empty: false },
      ],
    },
    order: ['made_at'],
  });
  const addFiles = useAddFiles(thread);
  const [open, setOpen] = useState(text !== '');
  const [look, setLook] = useState<{
    id: Id;
    seen: string;
    shown: WrittenReply;
  }>();
  const [working, setWorking] = useState(false);
  const [sorry, setSorry] = useState<string>();
  const [isAnother, setIsAnother] = useState(false);
  const field = useId();
  const from =
    (senders.find(({ address }) => address === draft.from) ?? senders[0])
      ?.address ?? '';
  useEffect(() => setLook(undefined), [thread]);

  // No answer came, and the reply had been taken. Whoever finds it here still would send it twice. What was written since is another one.
  const isTaken =
    useFind('reply', {
      fields: [],
      where: { field: 'id', is: draft.reply || [] },
    })?.some(({ id }) => id === draft.reply) === true;
  useEffect(() => {
    if (!isTaken || working || !files) return;
    const isMore = files.some(({ id }) => !draft.files?.includes(id));
    if (now !== draft.sent || isMore) {
      write({ reply: '', sent: '', files: '' });
      setSorry(undefined);
      setIsAnother(true);

      return;
    }
    letGo();
    setLook(undefined);
    setOpen(false);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isTaken, working, files === undefined]);

  const ask = {
    thread,
    from,
    text,
    also,
    files: files?.map(({ id }) => id) ?? [],
  };
  const attempt = async (what: () => Promise<void>) => {
    setWorking(true);
    setSorry(undefined);
    await what().catch((e) => {
      setSorry(sentence(e));
      // When nobody knows whether it went, the same call is sent again, and not a second reply.
      if (e instanceof Refused && !['busy', 'broken'].includes(e.refusal.code))
        setLook(undefined);
    });
    setWorking(false);
  };
  const review = () =>
    attempt(async () => {
      const id = crypto.randomUUID();
      const { answer, seen } = await scope.act('reply.write', ask, {
        id,
        preview: true,
      });
      setLook({ id, seen: seen ?? '', shown: answer });
    });
  const send = () =>
    attempt(async () => {
      if (!look) return;
      write({
        reply: look.shown.reply,
        sent: now,
        files: ask.files.join(' '),
      });
      await scope.act('reply.write', ask, { id: look.id, expect: look.seen });
      setLook(undefined);
      letGo();
      setIsAnother(false);
      setOpen(false);
    });

  if (!open)
    return (
      <div>
        {senders.length > 0 ? (
          <>
            <Button
              color="accent"
              variant="solid"
              disabled={busy}
              onClick={() => {
                // Whoever has begun with all of them and written nothing has thought better of it.
                if (!text) write({ also: '' });
                setOpen(true);
              }}
            >{t`Reply`}</Button>
            {others.length > 0 && (
              <Button
                disabled={busy}
                onClick={() => {
                  write({ also: others.map(({ address }) => address).join(' ') });
                  setOpen(true);
                }}
              >{t`Reply to all`}</Button>
            )}
          </>
        ) : (
          answer && <span>{t`Mail from Scope is not set up yet.`}</span>
        )}
        {actions}
      </div>
    );

  const before = isAnother && (
    <p role="status">{t`Your reply before this one reached Scope, though no answer came. It stands in the conversation, with how it went. What you write here is another one.`}</p>
  );

  if (look)
    return (
      <section aria-label={t`Review reply`}>
        {before}
        <dl>
          <dt>{t`From`}</dt>
          <dd>{written(look.shown.from.address, look.shown.from.name)}</dd>
          <dt>{t`To`}</dt>
          <dd>
            {[look.shown.to, ...look.shown.also]
              .map(({ address, name }) => written(address, name))
              .join(', ')}
          </dd>
          {look.shown.answers_go_to !== look.shown.from.address && (
            <>
              <dt>{t`Replies go to`}</dt>
              <dd>{look.shown.answers_go_to}</dd>
            </>
          )}
          <dt>{t`Subject`}</dt>
          <dd>{look.shown.subject}</dd>
          {look.shown.files.length > 0 && (
            <>
              <dt>{t`Files`}</dt>
              <dd>{look.shown.files.join(', ')}</dd>
            </>
          )}
        </dl>
        <iframe
          title={t`The reply as it is sent`}
          sandbox=""
          srcDoc={look.shown.html}
        />
        {sorry && <p role="alert">{sorry}</p>}
        <div>
          <Button
            color="accent"
            variant="solid"
            disabled={working}
            onClick={send}
          >
            {working ? t`Sending` : t`Send reply`}
          </Button>
          <Button
            disabled={working}
            onClick={() => setLook(undefined)}
          >{t`Edit`}</Button>
        </div>
      </section>
    );

  return (
    <section aria-label={t`Reply`}>
      {before}
      <label htmlFor={`${field}from`}>{t`From`}</label>
      <select
        id={`${field}from`}
        value={from}
        onChange={(event) => write({ from: event.target.value })}
      >
        {senders.map(({ address, name, own }) => (
          <option key={address} value={address}>
            {written(address, name)}
            {own && ` (${t`signed`})`}
          </option>
        ))}
      </select>
      <p>
        {t`To`} {to}
      </p>
      {others.length > 0 && (
        <fieldset>
          <legend>{t`Also in this message. They only get the reply if you tick them.`}</legend>
          {others.map(({ address, name }) => (
            <label key={address}>
              <input
                type="checkbox"
                checked={also.includes(address)}
                onChange={() =>
                  write({
                    also: (also.includes(address)
                      ? also.filter((one) => one !== address)
                      : [...also, address]
                    ).join(' '),
                  })
                }
              />
              {written(address, name)}
            </label>
          ))}
        </fieldset>
      )}
      <label htmlFor={`${field}text`}>{t`Message`}</label>
      <textarea
        id={`${field}text`}
        rows={8}
        // Whoever presses Reply writes next.
        autoFocus
        value={text}
        onChange={(event) => write({ text: event.target.value })}
      />
      {files?.map(({ id, name }) => (
        <span key={id}>
          <IconPaperclip size={14} /> {name}{' '}
          <button
            type="button"
            aria-label={t`Take ${name ?? ''} away`}
            onClick={() =>
              void attempt(async () => {
                await scope.change([{ kind: 'file', id, trash: true }]);
              })
            }
          >
            <IconX size={14} />
          </button>
        </span>
      ))}
      <label>
        <IconPaperclip size={14} /> {t`Attach files`}
        <input
          type="file"
          multiple
          disabled={working}
          onChange={({ target }) => {
            const chosen = [...(target.files ?? [])];
            target.value = '';
            void attempt(() => addFiles(chosen));
          }}
        />
      </label>
      {sorry && <p role="alert">{sorry}</p>}
      <div>
        <Button
          color="accent"
          variant="solid"
          disabled={working || !text.trim()}
          onClick={review}
        >
          {working ? t`Preparing` : t`Review reply`}
        </Button>
        <Button
          disabled={working}
          onClick={() => {
            setOpen(false);
            setSorry(undefined);
          }}
        >{t`Cancel`}</Button>
      </div>
    </section>
  );
};
