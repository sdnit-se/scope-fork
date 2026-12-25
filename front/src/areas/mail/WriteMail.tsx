import { useLingui } from '@lingui/react/macro';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { type Operations, scope, useFind } from 'scope';

import { addressesIn } from '@/records/addresses';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { asWritten, useDraft } from '~/areas/unsent';
import { moment } from '~/areas/mailbox/mail';
import { word } from '~/areas/word';
import { intoView, MailPanel, useOneAtATime } from './MailPanel';
import { SaveOn } from './SaveOn';

type Begun = Operations['mail.begin']['gives'];
type Review = Operations['mail.review']['gives'];
type Draft = Record<
  | 'from'
  | 'to'
  | 'cc'
  | 'subject'
  | 'text'
  | 'answers'
  /** The records that somebody has ticked or unticked themselves. That holds until the mail has gone, however often they mend it. */
  | 'ticked'
  /** The note that it was last sent as, for whoever never heard whether it went, and all that was written then. */
  | 'note'
  | 'sent',
  string
>;

const addresses = (text: string) =>
  addressesIn(text).map((one) => one.toLowerCase());

const time = (at: string, locale: string) =>
  new Date(at).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });

/** Writes one mail from the person's own Gmail about the record that is open. Nothing goes before it has been looked over. */
export default function WriteMail() {
  const { id = '' } = useParams();
  const { t, i18n } = useLingui();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const { busy, sorry, run } = useOneAtATime();
  const [begun, setBegun] = useState<Begun>();
  const [draft, write, letGo] = useDraft<Draft>(`mail about ${id}`);
  const { cc = '', subject = '', text = '', answers = '' } = draft;
  const to = draft.to ?? begun?.to.join(', ') ?? '';
  const from =
    begun?.senders.find((one) => one.address === draft.from)?.address ??
    begun?.senders.find((one) => one.usual)?.address ??
    '';
  const now = asWritten<Draft>(draft, 'note', 'sent', 'ticked');
  const asked = useSearchParams()[0].get('to');
  const [phrase, setPhrase] = useState('');
  const [review, setReview] = useState<Review>();
  const ticked: Record<string, boolean> = JSON.parse(draft.ticked || '{}');
  const links =
    review?.links
      .filter((one) => ticked[one.id] ?? one.usual)
      .map((one) => one.id) ?? [];
  // What has been handed over is on the note. Here it is needed only by whoever is told that it did not go.
  const [handed, setHanded] = useState<{ note: string; draft: typeof draft }>();
  const note = handed?.note ?? '';
  const tried = draft.note ?? '';
  // Whether they are asked if opens and clicks may be counted.
  const [asks, setAsks] = useState(false);
  const phrases = useFind('phrase', {
    fields: ['name', 'subject', 'text'],
    order: ['name'],
  });
  const went = useFind('note', {
    fields: ['went', 'went_why'],
    where: { field: 'id', is: note || tried || id },
  })?.find((one) => one.id === (note || tried));

  // No answer came, and the mail had been taken. Whoever finds it here still would send it twice. What was written since is another one.
  const isTaken = !note && !busy && went !== undefined;
  useEffect(() => {
    if (!isTaken) return;
    const { note: taken = '', sent, ...written } = draft;
    setHanded({ note: taken, draft: written });
    setReview(undefined);
    if (now === sent) letGo();
    else write({ note: '', sent: '' });
    // oxlint-disable-next-line react/exhaustive-deps
  }, [isTaken]);

  const begin = () =>
    run(async () => {
      setBegun((await scope.act('mail.begin', { id })).answer);
    });

  // oxlint-disable-next-line react/exhaustive-deps
  useEffect(() => void begin(), [id]);

  // Whoever has pressed an address writes there, whatever they began before.
  useEffect(() => {
    if (asked && !addresses(draft.to ?? '').includes(asked)) write({ to: asked });
    // oxlint-disable-next-line react/exhaustive-deps
  }, [asked]);

  const look = (asking = asks) =>
    run(async () => {
      const { answer } = await scope.act('mail.review', {
        about: id,
        from: from || null,
        to: addresses(to),
        cc: addresses(cc),
        subject,
        text,
        answers: answers || null,
        asks: asking,
      });

      setReview(answer);
      setAsks(asking);
    });

  const send = async (reviewed: Review) => {
    const call = { mail: reviewed.mail, seal: reviewed.seal, links };
    write({ note: reviewed.mail.note, sent: now });
    // The same id again is the same mail, so asking once more after a broken line sends nothing twice.
    const done = await run(() =>
      scope.act('mail.write', call, { id: reviewed.mail.note }),
    );

    if (done) {
      // Without the note of an earlier try, or Edit would find that one taken and show once more how it went.
      const { note: _, sent: __, ...written } = draft;
      setHanded({ note: reviewed.mail.note, draft: written });
      letGo();
      setReview(undefined);
    }
  };

  const settle = (which: string, sent: boolean) =>
    run(async () => {
      await scope.act('mail.settle', { note: which, sent });
      setBegun((await scope.act('mail.begin', { id })).answer);
    });

  const answer = (which: string) => {
    const old = begun?.threads.find((one) => one.note === which)?.subject;

    write({ answers: which });
    if (old && !subject) {
      write({ subject: /^(re|sv):/i.test(old) ? old : `Re: ${old}` });
    }
  };

  const insert = (which: string) => {
    const one = phrases?.find((each) => each.id === which);

    if (!answers && one?.subject) {
      write({ subject: one.subject });
    }
    write({ text: one?.text ?? '' });
    setPhrase('');
  };

  const again = () => {
    setHanded(undefined);
    setAsks(false);
    void begin();
  };

  const signatures: Record<string, string> = {
    none: t`No signature: your Gmail has none saved for this address.`,
    unread: t`No signature: connect Gmail for reading too, and your signature there comes along.`,
    unreadable: t`No signature: the one in your Gmail could not be read. Press Edit and look it over again to try once more.`,
    no_picture: t`No signature: a picture in the one in your Gmail could not be read, and it is not sent without it. Press Edit and look it over again to try once more.`,
  };

  const settled = (which: string) => (
    <span className="actions">
      <button
        type="button"
        disabled={busy}
        onClick={() => void settle(which, true)}
      >{t`It is among Sent`}</button>
      <button
        type="button"
        disabled={busy}
        onClick={() => void settle(which, false)}
      >{t`It was not sent`}</button>
    </span>
  );

  const connect = (
    <Link to="/settings/app-preferences">{t`Connect Gmail`}</Link>
  );
  const unsure = begun?.unsure.filter((one) => one.note !== note) ?? [];

  if (note) {
    const state = went?.went ?? 'sending';

    return (
      <MailPanel aria-label={t`Send mail`}>
        <h2>
          {state === 'sent'
            ? t`Sent ✓`
            : state === 'sending'
              ? t`Sending…`
              : state === 'not_sent'
                ? t`Not sent`
                : t`Nobody knows whether it was sent`}
        </h2>
        <p role={state === 'not_sent' || state === 'unsure' ? 'alert' : 'status'}>
          {state === 'sent'
            ? t`The mail has left your Gmail and is kept on the records you chose.`
            : state === 'sending'
              ? t`You can close this. The mail is kept on the records you chose, and the note says how it went.`
              : state === 'not_sent'
                ? t`Nothing has left your Gmail.`
                : t`Look in Sent in your Gmail and say here what happened. Do not send it again before you have looked.`}{' '}
          {state === 'not_sent' && word(went?.went_why ?? '')}
        </p>
        {state !== 'not_sent' && now !== '[]' && (
          <p>{t`What you have written since is still here. Press Write a new mail.`}</p>
        )}
        {state === 'unsure' && settled(note)}
        <div className="actions last">
          {state === 'not_sent' ? (
            <button
              type="button"
              onClick={() => {
                write(handed?.draft ?? {});
                setHanded(undefined);
              }}
            >{t`Edit`}</button>
          ) : (
            <button type="button" onClick={again}>{t`Write a new mail`}</button>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => void closeSidePanelMenu()}
          >{t`Done`}</button>
        </div>
      </MailPanel>
    );
  }

  return (
    <MailPanel aria-label={t`Send mail`}>
      {review && <h2>{t`Look it over before you send`}</h2>}
      {sorry && (
        <p role="alert" ref={intoView}>
          {sorry}
        </p>
      )}
      {!begun && sorry && !busy && (
        <button type="button" onClick={() => void begin()}>{t`Try again`}</button>
      )}
      {begun?.no_sending && (
        <p role="alert">
          {word(begun.no_sending)} {connect}
        </p>
      )}
      {unsure.length > 0 && !review && (
        <div role="region" aria-label={t`Mail that may have been sent`}>
          <h3>{t`Look at these`}</h3>
          <p>{t`Nobody knows whether Gmail sent them. Look in Sent in your Gmail, and then say what happened.`}</p>
          <ul>
            {unsure.map((one) => (
              <li key={one.note}>
                {one.subject || t`(no subject)`}
                {one.at && ` · ${moment(one.at)}`}
                {settled(one.note)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {begun?.sends && !review && (
        <fieldset disabled={busy}>
          {begun.senders.length > 1 ? (
            <label className="field">
              {t`From`}
              <select
                value={from}
                onChange={(event) => write({ from: event.target.value })}
              >
                {begun.senders.map(({ address, name }) => (
                  <option key={address} value={address}>
                    {name ? `${name} <${address}>` : address}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>
              {t`From`}: <strong>{from || begun.sends}</strong>
              {!begun.reads && (
                <small>
                  {' '}
                  {t`Connect Gmail for reading too, and answers stay together in your own Gmail.`}{' '}
                  {connect}
                </small>
              )}
            </p>
          )}
          <label className="field">
            {t`To`}
            <input
              value={to}
              autoComplete="off"
              placeholder={t`name@customer.com`}
              onChange={(event) => write({ to: event.target.value })}
            />
          </label>
          {begun.people.length > 0 && (
            <div role="group" aria-label={t`Contacts at the company`}>
              <p>{t`Choose among the contacts at the company:`}</p>
              <span className="actions">
                {begun.people.map(({ address, name }) => (
                  <button
                    key={address}
                    type="button"
                    disabled={addresses(to).includes(address)}
                    onClick={() =>
                      write({ to: [...addresses(to), address].join(', ') })
                    }
                  >
                    + {name ? `${name} (${address})` : address}
                  </button>
                ))}
              </span>
            </div>
          )}
          <label className="field">
            {t`Copy to`}
            <input
              value={cc}
              autoComplete="off"
              onChange={(event) => write({ cc: event.target.value })}
            />
          </label>
          {begun.threads.length > 0 && (
            <label className="field">
              {t`Answer`}
              <select
                value={answers}
                onChange={(event) => answer(event.target.value)}
              >
                <option value="">{t`A new mail`}</option>
                {begun.threads.map((one) => (
                  <option key={one.note} value={one.note}>
                    {one.subject || t`(no subject)`}
                    {one.at && ` · ${new Date(one.at).toLocaleDateString(i18n.locale)}`}
                  </option>
                ))}
              </select>
            </label>
          )}
          {phrases && phrases.length > 0 && (
            <label className="field">
              {t`Saved text`}
              <select
                value={phrase}
                onChange={({ target: { value } }) =>
                  subject.trim() || text.trim()
                    ? setPhrase(value)
                    : insert(value)
                }
              >
                <option value="">{t`Choose a saved text…`}</option>
                {phrases.map((one) => (
                  <option key={one.id} value={one.id}>
                    {one.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {phrase && (
            <div role="alertdialog" aria-label={t`Replace the text`} className="notice">
              <p>{t`Do you want to replace what you have written with the saved text?`}</p>
              <span className="actions">
                <button type="button" onClick={() => insert(phrase)}>{t`Replace`}</button>
                <button type="button" onClick={() => setPhrase('')}>{t`Keep my text`}</button>
              </span>
            </div>
          )}
          <label className="field">
            {t`Subject`}
            <input
              value={subject}
              maxLength={200}
              onChange={(event) => write({ subject: event.target.value })}
            />
          </label>
          <label className="field">
            {t`Text`}
            <textarea
              value={text}
              rows={10}
              maxLength={20000}
              onChange={(event) => write({ text: event.target.value })}
            />
          </label>
          <div className="actions last">
            <button
              type="button"
              className="primary"
              disabled={busy || !to.trim() || !subject.trim() || !text.trim()}
              onClick={() => void look()}
            >{t`Look it over`}</button>
          </div>
        </fieldset>
      )}
      {review && (
        <div role="region" aria-label={t`Look it over before you send`}>
          <dl>
            <dt>{t`From`}</dt>
            <dd>{review.mail.from}</dd>
            <dt>{t`To`}</dt>
            <dd>{review.mail.draft.to.join(', ')}</dd>
            {!!review.mail.draft.cc?.length && (
              <>
                <dt>{t`Copy to`}</dt>
                <dd>{review.mail.draft.cc.join(', ')}</dd>
              </>
            )}
            <dt>{t`Subject`}</dt>
            <dd>
              <strong>{review.mail.draft.subject}</strong>
            </dd>
            {review.answers && (
              <>
                <dt>{t`In reply to`}</dt>
                <dd>
                  {review.answers.subject}
                  {!review.answers.known &&
                    ` · ${t`A new conversation to the recipient`}`}
                </dd>
              </>
            )}
          </dl>
          {review.page ? (
            <>
              <iframe
                title={t`The mail as it is sent`}
                sandbox=""
                referrerPolicy="no-referrer"
                srcDoc={review.page}
              />
              <details>
                <summary>{t`The same mail in plain text`}</summary>
                <pre>
                  {[review.mail.said, review.below].filter(Boolean).join('\n\n')}
                </pre>
              </details>
            </>
          ) : (
            <pre>{review.mail.said}</pre>
          )}
          {signatures[review.signed] && (
            <p role="status">{signatures[review.signed]}</p>
          )}
          {review.counted === 'yes' && (
            <p role="status">{t`They have agreed that you see when they open your mail and what they click on. A click comes to your inbox.`}</p>
          )}
          {review.counted === 'ask' && (
            <label className="check">
              <input
                type="checkbox"
                checked={asks}
                disabled={busy}
                onChange={({ target }) => void look(target.checked)}
              />
              <span>
                {t`Ask whether you may see when they open your mail and what they click on`}
                <small>
                  {review.asked_at
                    ? t`You asked on ${new Date(review.asked_at).toLocaleDateString(i18n.locale)}, and they have not answered.`
                    : t`They answer yes or no on a page of their own. Nothing is counted before that.`}
                </small>
              </span>
            </label>
          )}
          {review.no_mailings.length > 0 && (
            <p role="alert">{t`No mailings go to ${review.no_mailings.join(', ')}: they do not want any, or mail to them has come back. A personal mail can still be sent.`}</p>
          )}
          {review.just_sent.length > 0 && (
            <p role="alert">{t`You sent a mail with the same subject less than an hour ago, at ${review.just_sent.map((at) => time(at, i18n.locale)).join(', ')}. See that it is not the same mail once more.`}</p>
          )}
          <SaveOn
            title={t`Keep on`}
            links={review.links}
            chosen={links}
            choose={(one, isOn) =>
              write({ ticked: JSON.stringify({ ...ticked, [one]: isOn }) })
            }
            disabled={busy}
          />
          <div className="actions last">
            <button
              type="button"
              disabled={busy}
              onClick={() => setReview(undefined)}
            >{t`Edit`}</button>
            <button
              type="button"
              className="primary"
              disabled={busy || links.length === 0}
              onClick={() => void send(review)}
            >{t`Send now`}</button>
          </div>
        </div>
      )}
      {busy && <p role="status">{t`Working…`}</p>}
    </MailPanel>
  );
}
