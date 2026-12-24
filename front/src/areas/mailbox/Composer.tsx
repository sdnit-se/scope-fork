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

import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';
import { type Other } from '~/areas/mailbox/Reader';
import { written } from '~/areas/mailbox/mail';

/** What is written in each conversation and not sent. It is still there after a look at another one, and when the page is loaded again. */
export const textsState = createAtomState<Record<Id, string>>({
  key: 'mailbox.texts',
  defaultValue: {},
  useSessionStorage: true,
});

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
  const [texts, setTexts] = useAtomState(textsState);
  const text = texts[thread] ?? '';
  const setText = (next: string) =>
    setTexts(({ [thread]: _, ...others }) =>
      next ? { ...others, [thread]: next } : others,
    );
  const [open, setOpen] = useState(text !== '');
  const [as, setAs] = useState<string>();
  const [also, setAlso] = useState<string[]>([]);
  const [look, setLook] = useState<{
    id: Id;
    seen: string;
    shown: WrittenReply;
  }>();
  const [working, setWorking] = useState(false);
  const [sorry, setSorry] = useState<string>();
  const [narrow, setNarrow] = useState(false);
  const field = useId();
  const from = as ?? senders[0]?.address ?? '';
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
      setText('');
      setAlso([]);
      setOpen(false);
    });

  if (!open)
    return (
      <div>
        {senders.length > 0 ? (
          <Button
            color="accent"
            variant="solid"
            disabled={busy}
            onClick={() => setOpen(true)}
          >{t`Reply`}</Button>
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
        onChange={(event) => setAs(event.target.value)}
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
                  setAlso(
                    also.includes(address)
                      ? also.filter((one) => one !== address)
                      : [...also, address],
                  )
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
        value={text}
        onChange={(event) => setText(event.target.value)}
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
