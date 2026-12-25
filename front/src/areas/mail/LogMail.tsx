import { useLingui } from '@lingui/react/macro';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { type Operations, scope } from 'scope';

import { moment } from '~/areas/mailbox/mail';
import { useUnsent } from '~/areas/unsent';
import { word } from '~/areas/word';
import { intoView, MailPanel, useOneAtATime } from './MailPanel';
import { SaveOn } from './SaveOn';

type Hit = Operations['mail.search']['gives']['hits'][number];
type Opened = Operations['mail.open']['gives'];
type Logged = Operations['mail.log']['gives'];
type Picked = Omit<Operations['mail.open']['with'], 'about'>;
type Newcomer = { given: string; family: string; company: string };

/** A call may not be larger, and a source with files in it can be. */
const LARGEST_SOURCE = 1_000_000;

/** Keeps a mail that was sent or received elsewhere, as a note on the records that the person chooses. */
export default function LogMail() {
  const { id = '' } = useParams();
  const { t } = useLingui();
  const { busy, sorry, run } = useOneAtATime();
  const [reads, setReads] = useState<string | null>();
  const [why, setWhy] = useState('');
  const [pasting, setPasting] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<Hit[]>();
  const [next, setNext] = useState<{ text: string; after: string }>();
  // It can be a large one, and it is somebody's mail, so it lasts as long as the page and is never written down.
  const [source, setSource] = useUnsent(`source for ${id}`, true);
  const [opened, setOpened] = useState<Opened>();
  const [links, setLinks] = useState<string[]>([]);
  const [people, setPeople] = useState<Record<string, Newcomer>>({});
  const [logged, setLogged] = useState<Logged>();
  const picked = useRef<HTMLHeadingElement>(null);

  // It stands below all that was found, and whoever has pressed at the first of those would not know that it is there.
  useEffect(
    () => void picked.current?.scrollIntoView?.({ block: 'start' }),
    [opened],
  );

  const search = async (text: string, after?: string) => {
    const { answer } = await scope.act('mail.search', { text, after });

    setHits((now) =>
      after ? [...(now ?? []), ...answer.hits] : answer.hits,
    );
    setNext(answer.next ? { text, after: answer.next } : undefined);
  };

  const begin = () =>
    run(async () => {
      const { answer } = await scope.act('mail.begin', { id });
      const text = answer.to.join(' OR ');

      setReads(answer.reads ?? null);
      setWhy(answer.no_reading ?? '');
      setPasting(!answer.reads);
      if (answer.reads && text) {
        setQuery(text);
        await search(text);
      }
    });

  // oxlint-disable-next-line react/exhaustive-deps
  useEffect(() => void begin(), [id]);

  const open = (what: Picked) =>
    run(async () => {
      setLogged(undefined);
      const { answer } = await scope.act('mail.open', { about: id, ...what });

      setOpened(answer);
      setLinks(answer.links.filter((one) => one.usual).map((one) => one.id));
      setPeople({});
    });

  const log = ({ mails, found_in }: Opened) =>
    run(async () => {
      const { answer } = await scope.act('mail.log', {
        mails,
        found_in,
        links,
        people: Object.entries(people).map(([address, one]) => ({
          address,
          given: one.given,
          family: one.family,
          company: one.company || null,
        })),
      });

      setLogged(answer);
      setOpened(undefined);
      setSource('');
    });

  const directions: Record<string, string> = {
    received: t`Received`,
    sent: t`Sent`,
    internal: t`Internal`,
  };
  const companies = opened?.links.filter((one) => one.kind === 'company') ?? [];
  const count = opened?.mails.length ?? 0;

  return (
    <MailPanel aria-label={t`Log mail`}>
      <p className="muted">{t`Only the mail or the conversation you pick is kept, as a note on the records you tick. Whoever may read notes can read it, also if the mailbox is disconnected later.`}</p>
      {sorry && (
        <p role="alert" ref={intoView}>
          {sorry}
        </p>
      )}
      <p>
        {reads
          ? t`Gmail is connected, for reading only: ${reads}`
          : reads === null && (
              <>
                {word(why)}{' '}
                <Link to="/settings/app-preferences">{t`Connect Gmail`}</Link>{' '}
                {t`Until then you can paste the source of the mail below.`}
              </>
            )}
      </p>
      <div
        className="actions"
        role="group"
        aria-label={t`Where the mail comes from`}
      >
        <button
          type="button"
          disabled={busy || !reads}
          aria-pressed={!pasting}
          onClick={() => setPasting(false)}
        >{t`Search in Gmail`}</button>
        <button
          type="button"
          disabled={busy}
          aria-pressed={pasting}
          onClick={() => setPasting(true)}
        >{t`Paste the source`}</button>
      </div>
      {!pasting && reads && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => search(query));
          }}
        >
          <label className="field">
            {t`Search in Gmail`}
            <input
              value={query}
              placeholder="from:name@customer.com newer_than:30d"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <button type="submit" disabled={busy || !query.trim()}>{t`Search`}</button>
          {hits?.length === 0 && (
            <p className="muted">{t`No mail fits the search.`}</p>
          )}
          <ul>
            {hits?.map((hit) => {
              const subject = hit.subject || t`(no subject)`;

              return (
                <li key={hit.id}>
                  <strong>{subject}</strong> · {hit.from}
                  {hit.at && ` · ${moment(hit.at)}`}
                  <p className="muted">{hit.begins}</p>
                  <span className="actions">
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={t`Pick the mail: ${subject}`}
                      onClick={() => void open({ message: hit.id })}
                    >{t`Pick the mail`}</button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={t`Pick the whole conversation: ${subject}`}
                      onClick={() => void open({ thread: hit.thread })}
                    >{t`Pick the whole conversation`}</button>
                  </span>
                </li>
              );
            })}
          </ul>
          {next && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void run(() => search(next.text, next.after))}
            >{t`Show more mail`}</button>
          )}
        </form>
      )}
      {pasting && (
        <>
          <label className="field">
            {t`The source of the mail`}
            <textarea
              value={source}
              rows={6}
              placeholder={t`In Gmail: open the mail → ⋮ → Show original → Copy to clipboard, and paste it here.`}
              onChange={(event) => setSource(event.target.value)}
            />
          </label>
          {source.length > LARGEST_SOURCE && (
            <p role="alert">{t`That mail is too large to paste. Pick it in Gmail instead, or paste it without its files.`}</p>
          )}
          <button
            type="button"
            disabled={busy || !source.trim() || source.length > LARGEST_SOURCE}
            onClick={() => void open({ source })}
          >{t`Read the mail`}</button>
        </>
      )}
      {opened && (
        <>
          <h3 ref={picked}>
            {count === 1
              ? t`The mail you picked`
              : t`The conversation you picked · ${count} mails`}
          </h3>
          <ul>
            {opened.mails.map(({ mail, direction, note }) => (
              <li key={mail.id}>
                <strong>{mail.subject || t`(no subject)`}</strong> ·{' '}
                {directions[direction]} ·{' '}
                {mail.at ? moment(mail.at) : t`No date`}
                <p className="muted">
                  {t`From`} {mail.from?.address ?? '—'} → {[...mail.to, ...mail.cc].map((one) => one.address).join(', ') || '—'}
                  {mail.files.length > 0 &&
                    ` · ${t`${mail.files.length} files, which are not kept`}`}
                </p>
                {note && (
                  <p>{t`Kept already. Keeping it again only adds the records you tick.`}</p>
                )}
              </li>
            ))}
          </ul>
          <SaveOn
            title={t`Link to`}
            links={opened.links}
            chosen={links}
            choose={(one, isOn) =>
              setLinks(
                isOn ? [...links, one] : links.filter((each) => each !== one),
              )
            }
            disabled={busy}
          />
          {opened.strangers.length > 0 && (
            <fieldset disabled={busy}>
              <legend>{t`People in the mail who are not in the CRM`}</legend>
              <p className="muted">{t`Tick only those who are to become contacts. Other addresses stand in the text of the note alone.`}</p>
              {opened.strangers.map(({ address, name, company }) => {
                const one = people[address];
                const change = (more: Partial<Newcomer>) =>
                  setPeople((now) => ({
                    ...now,
                    [address]: { ...now[address], ...more },
                  }));

                return (
                  <div key={address}>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={one !== undefined}
                        onChange={({ target: { checked } }) => {
                          const [given = '', ...family] = (
                            name || address.split('@')[0]
                          ).split(/\s+/);
                          const { [address]: _, ...others } = people;

                          setPeople(
                            checked
                              ? {
                                  ...others,
                                  [address]: {
                                    given,
                                    family: family.join(' '),
                                    // One that is not among those below would be saved and not shown.
                                    company:
                                      companies.find(({ id }) => id === company)
                                        ?.id ?? '',
                                  },
                                }
                              : others,
                          );
                        }}
                      />
                      {t`Make a contact of ${address}`}
                    </label>
                    {one && (
                      <>
                        <label className="field">
                          {t`First name`}
                          <input
                            value={one.given}
                            onChange={(event) =>
                              change({ given: event.target.value })
                            }
                          />
                        </label>
                        <label className="field">
                          {t`Last name`}
                          <input
                            value={one.family}
                            onChange={(event) =>
                              change({ family: event.target.value })
                            }
                          />
                        </label>
                        <label className="field">
                          {t`Company`}
                          <select
                            value={one.company}
                            onChange={(event) =>
                              change({ company: event.target.value })
                            }
                          >
                            <option value="">{t`No company`}</option>
                            {companies.map((each) => (
                              <option key={each.id} value={each.id}>
                                {each.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                  </div>
                );
              })}
            </fieldset>
          )}
          <div className="actions last">
            <button
              type="button"
              className="primary"
              disabled={
                busy ||
                (links.length === 0 && Object.keys(people).length === 0)
              }
              onClick={() => void log(opened)}
            >
              {count === 1 ? t`Keep the mail` : t`Keep ${count} mails`}
            </button>
          </div>
        </>
      )}
      {busy && <p role="status">{t`Working…`}</p>}
      {logged && (
        <p role="status" ref={intoView}>
          {logged.kept > 0 && t`Kept ✓ New here: ${logged.kept}.`}{' '}
          {logged.again > 0 &&
            t`Here already: ${logged.again}, with ${logged.linked} new links.`}{' '}
          {logged.people > 0 && t`New contacts: ${logged.people}.`}
        </p>
      )}
    </MailPanel>
  );
}
