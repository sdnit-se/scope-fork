import { t } from '@lingui/core/macro';
import { type ReactNode, useEffect, useId, useState } from 'react';
import {
  type Id,
  Refused,
  scope,
  sentence,
  useAnswer,
  type MailboxWrittenReply as WrittenReply,
} from 'scope';
import { Button } from 'twenty-ui/primitives';

import { type Other } from '~/areas/mailbox/Reader';
import { written } from '~/areas/mailbox/mail';
import { useDraft } from '~/areas/unsent';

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
  const [draft, write, letGo] = useDraft<{
    text: string;
    from: string;
    also: string;
  }>(`reply of ${thread}`);
  const text = draft.text ?? '';
  const also = (draft.also ?? '').split(' ').filter(Boolean);
  const [open, setOpen] = useState(text !== '');
  const [look, setLook] = useState<{
    id: Id;
    seen: string;
    shown: WrittenReply;
  }>();
  const [working, setWorking] = useState(false);
  const [sorry, setSorry] = useState<string>();
  const [narrow, setNarrow] = useState(false);
  const field = useId();
  const from =
    (senders.find(({ address }) => address === draft.from) ?? senders[0])
      ?.address ?? '';
  useEffect(() => setLook(undefined), [thread]);

  const ask = { thread, from, text, also };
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
      await scope.act('reply.write', ask, { id: look.id, expect: look.seen });
      setLook(undefined);
      letGo();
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
              onClick={() => setOpen(true)}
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

  if (look)
    return (
      <section aria-label={t`Review reply`}>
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
        </dl>
        <select
          aria-label={t`Preview width`}
          value={narrow ? 'phone' : 'desktop'}
          onChange={(event) => setNarrow(event.target.value === 'phone')}
        >
          <option value="desktop">{t`Desktop`}</option>
          <option value="phone">{t`Phone`}</option>
        </select>
        <iframe
          title={t`The reply as it is sent`}
          sandbox=""
          srcDoc={look.shown.html}
          data-narrow={narrow}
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
