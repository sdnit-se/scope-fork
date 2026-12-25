import { useLingui } from '@lingui/react/macro';
import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Id, scope, useAnswer } from 'scope';

import { through } from '~/areas/word';
import { MailPanel, useOneAtATime } from '~/areas/mail/MailPanel';
import { toldBy, whyStopped } from '~/areas/audience/why';
import { moment } from '~/areas/mailbox/mail';
import { useDraft } from '~/areas/unsent';

/** A time as `datetime-local` takes it, in the zone of the reader. */
const local = (at: Date) =>
  new Date(at.getTime() - at.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);

const MOST = 100;

/** What somebody's address has said to mail, with the proof of it. */
const heardOf = async (id: Id) => {
  const { rows, rests } = await scope.find('person', {
    fields: ['name', 'email', 'address'],
    where: { field: 'id', is: id },
  });
  const person = rows[0];
  const address = person?.address?.id;
  const { answers } = await scope.call([
    { do: 'kinds', with: {} },
    ...(address === undefined
      ? []
      : [
          {
            do: 'find',
            with: {
              kind: 'address',
              fields: ['newsletters', 'measuring', 'personal', 'stopped_at', 'stopped_why'],
              where: { field: 'id', is: address },
            },
          },
          {
            do: 'find',
            with: {
              kind: 'consent',
              fields: ['about', 'said', 'source', 'told_by', 'happened', 'made_at', 'made_by', 'made_via'],
              where: { field: 'address', is: address },
              order: ['-happened', 'said'],
              limit: MOST + 1,
            },
          },
          {
            do: 'find',
            with: {
              kind: 'report',
              fields: ['what', 'words', 'happened'],
              where: {
                all: [
                  { field: 'address', is: address },
                  { field: 'what', is: ['bounced', 'complained', 'warning'] },
                ],
              },
              order: ['-happened'],
              limit: MOST + 1,
            },
          },
        ]),
  ]);

  return {
    person,
    may: answers[0].kinds
      .find(({ name }: { name: string }) => name === 'person')
      ?.may.includes('change') as boolean,
    stands: answers[1]?.rows[0] as Stands | undefined,
    said: (answers[2]?.rows ?? []) as Said[],
    reports: (answers[3]?.rows ?? []) as Reported[],
    rests: [...rests, 'address', 'consent', 'report'],
  };
};

/** What somebody says yes or no to, each for itself. */
type About = 'newsletters' | 'measuring' | 'personal';
type Answer = { said: 'yes' | 'no'; about: About };
type Proof = { source: string; happened: string };
type Stands = Record<About, 'yes' | 'no' | null> & {
  stopped_at: string | null;
  stopped_why: string | null;
};
type Said = {
  id: Id;
  about: About;
  said: 'yes' | 'no';
  source: string;
  told_by: string | null;
  happened: string;
  made_at: string;
  made_by: { name: string | null } | null;
  made_via: string | null;
};
type Reported = {
  id: Id;
  what: string;
  words: string | null;
  happened: string;
};

/** Beside a person: whether they want newsletters and may be measured, every yes and no with its proof, and a new one to write down. */
export default function Consent() {
  const { id = '' } = useParams();
  const { t } = useLingui();
  const { answer, sorry: unread } = useAnswer(() => heardOf(id), id);
  const { busy, sorry, run } = useOneAtATime();
  // The answer and what it is about are kept with the proof, or the proof of a yes would come back beside a no.
  const [draft, write, letGo] = useDraft<Answer & Proof>(`consent of ${id}`);
  // Whoever has written one down may have more from the same call, so the next begins with the same answer.
  const [last, setLast] = useState<Answer>({ said: 'no', about: 'newsletters' });
  const { said, about, source = '', happened = '' } = { ...last, ...draft };
  const [done, setDone] = useState(false);
  // The same press twice is written down once, also when the first answer was lost.
  const press = useRef<Id>(crypto.randomUUID());
  const email = answer?.person?.email;
  const abouts: Record<About, string> = {
    newsletters: t`Newsletters`,
    measuring: t`Opens and clicks in mailings`,
    personal: t`Opens and clicks in mail from a colleague`,
  };
  const saysOf = (one: About) =>
    answer?.stands?.[one] === 'yes'
      ? t`has said yes`
      : answer?.stands?.[one] === 'no'
        ? t`has said no`
        : t`has not said yes`;
  /** All of the answer goes along, also what stands there from the one before, or that would not be there after a look elsewhere. */
  const change = (more: Partial<Answer & Proof>) => {
    press.current = crypto.randomUUID();
    setDone(false);
    write({ said, about, ...more });
  };

  const record = () =>
    run(async () => {
      await scope.act(
        'consent.record',
        {
          person: id,
          email: email ?? '',
          about,
          yes: said === 'yes',
          source,
          happened: new Date(happened).toISOString(),
        },
        { id: press.current },
      );
      press.current = crypto.randomUUID();
      setLast({ said, about });
      letGo();
      setDone(true);
    });

  const bounces = answer?.reports.filter(({ what }) => what !== 'warning') ?? [];
  const warnings =
    answer?.reports.filter(({ what }) => what === 'warning') ?? [];

  return (
    <MailPanel aria-label={t`Consent to mail`}>
      <h2>{t`Consent to mail`}</h2>
      {unread && <p role="alert">{unread}</p>}
      {sorry && <p role="alert">{sorry}</p>}
      {answer && (
        <>
          <p>
            <strong>{email ?? t`No mail address`}</strong>
          </p>
          {(['newsletters', 'measuring', 'personal'] as const).map((one) => (
            <p key={one}>
              {abouts[one]}: {saysOf(one)}
            </p>
          ))}
          <p>
            {answer.stands?.stopped_at
              ? t`Nothing is sent to the address: ${whyStopped(answer.stands.stopped_why)}`
              : t`Mail to the address works, as far as is known.`}
          </p>
          {bounces.map((one) => (
            <p className="muted" key={one.id}>
              {one.what === 'bounced' ? t`Bounced` : t`Reported as spam`} ·{' '}
              {moment(one.happened)}
            </p>
          ))}
          <p className="muted">{t`A yes or a no belongs to the address, and neither to a list nor to the person. If the person gets another address, it stays with the old one. A yes does not lift a bounce or a complaint.`}</p>
          {!answer.may && (
            <p className="notice">{t`You can only read this. Writing down a yes or a no takes the right to change people.`}</p>
          )}
          {!email && (
            <p className="notice">{t`Give the person a mail address before you write down a yes or a no.`}</p>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void record();
            }}
          >
            <fieldset disabled={busy || !answer.may || !email}>
              <legend>{t`Write down a yes or a no`}</legend>
              <label className="field">
                {t`What it concerns`}
                <select
                  value={about}
                  onChange={({ target }) =>
                    change({ about: target.value as About })
                  }
                >
                  {Object.entries(abouts).map(([value, words]) => (
                    <option key={value} value={value}>
                      {words}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {t`What they said`}
                <select
                  value={said}
                  onChange={({ target }) =>
                    change({ said: target.value as 'yes' | 'no' })
                  }
                >
                  <option value="no">{t`No`}</option>
                  <option value="yes">{t`Yes`}</option>
                </select>
              </label>
              <label className="field">
                {t`Where it comes from`}
                <textarea
                  required
                  rows={3}
                  maxLength={2000}
                  value={source}
                  placeholder={t`A form, a mail or a call, and what the person agreed to or took back`}
                  onChange={({ target }) =>
                    change({ source: target.value })
                  }
                />
              </label>
              <label className="field">
                {t`When they said it`}
                <input
                  required
                  type="datetime-local"
                  max={local(new Date())}
                  value={happened}
                  onChange={({ target }) =>
                    change({ happened: target.value })
                  }
                />
              </label>
              <div className="actions">
                <button
                  type="button"
                  onClick={() => change({ happened: local(new Date()) })}
                >{t`Just now`}</button>
                <button type="submit" className="primary">
                  {t`Write it down`}
                </button>
              </div>
            </fieldset>
          </form>
          {done && <p role="status">{t`Written down`}</p>}
          <h3>{t`What this address has said`}</h3>
          {answer.said.length === 0 && (
            <p className="muted">{t`Nothing is written down.`}</p>
          )}
          <ul>
            {answer.said.slice(0, MOST).map((one) => {
              const by = toldBy(
                through(
                  one.told_by || one.made_by?.name || one.made_via || 'Scope',
                ),
              );

              return (
                <li key={one.id}>
                  <strong>{one.said === 'yes' ? t`Yes` : t`No`}</strong> ·{' '}
                  {abouts[one.about]} · {moment(one.happened)}
                  <p style={{ whiteSpace: 'pre-wrap' }}>{one.source}</p>
                  <small>{t`Written down by ${by} · ${moment(one.made_at)}`}</small>
                </li>
              );
            })}
          </ul>
          {answer.said.length > MOST && (
            <p className="muted">{t`These are the latest ${MOST}. Older ones are kept.`}</p>
          )}
          {warnings.length > 0 && (
            <>
              <h3>{t`Warnings from before`}</h3>
              <p className="muted">{t`They came along from the system that was used before Scope. They stop nothing, and are neither a yes nor a no.`}</p>
              <ul>
                {warnings.slice(0, MOST).map((one) => (
                  <li key={one.id}>
                    <strong>{one.words}</strong> · {moment(one.happened)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </MailPanel>
  );
}
