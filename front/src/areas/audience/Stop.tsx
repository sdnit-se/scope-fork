import { i18n } from '@lingui/core';
import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Id, scope, useAnswer } from 'scope';

import { targetState } from '@/lists/many/target';
import { whyStopped } from '~/areas/audience/why';
import { MailPanel, useOneAtATime } from '~/areas/mail/MailPanel';
import { useUnsent } from '~/areas/unsent';

/** As many as somebody can have an eye on at once. */
const MOST = 100;

const day = (iso: string | null) =>
  iso === null
    ? '—'
    : new Date(iso).toLocaleString(i18n.locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });

const standing = async (ids: Id[]) => {
  const people = await scope.find('person', {
    fields: ['name', 'email', 'blocked_at', 'blocked_why', 'address'],
    where: { field: 'id', is: ids },
    limit: MOST,
  });
  const address = ids.length === 1 && people.rows[0]?.address?.id;
  const others = address
    ? await scope.find('address', {
        fields: ['newsletters', 'stopped_at', 'stopped_why'],
        where: { field: 'id', is: address },
      })
    : undefined;

  return {
    people: people.rows,
    other: others?.rows[0],
    rests: [...people.rests, 'address', 'consent'],
  };
};

/** Beside one or several people: no newsletters or other mail to many from here on, or that they get them again. */
export default function Stop() {
  const { t } = useLingui();
  const target = useAtomValue(targetState);
  const { id } = useParams();
  const ids = id
    ? [id]
    : target?.kind === 'person'
      ? (target.ids ?? [])
      : [];
  const tooMany = ids.length > MOST;
  const { answer, sorry: unread } = useAnswer(
    () =>
      ids.length === 0 || tooMany
        ? Promise.resolve({ people: [], other: undefined, rests: ['person'] })
        : standing(ids),
    ids.join(' '),
  );
  const { busy, sorry, run } = useOneAtATime();
  const [why, setWhy] = useUnsent(`mailings to ${ids.join(' ')}`);
  const [done, setDone] = useState('');

  if (ids.length === 0 || tooMany)
    return (
      <MailPanel aria-label={t`Automatic mailings`}>
        <h2>{t`Automatic mailings`}</h2>
        <p className="notice">
          {tooMany
            ? t`Pick ${MOST} people at most.`
            : t`Pick one or several people.`}
        </p>
      </MailPanel>
    );

  const people = answer?.people ?? [];
  const stopped = people.filter(({ blocked_at }) => blocked_at !== null);
  const lets = people.length > 0 && stopped.length === people.length;
  const rest = people.filter(
    ({ blocked_at }) => (blocked_at !== null) === lets,
  );
  const one = people.length === 1 ? people[0] : undefined;
  const missing = ids.length - people.length;

  const save = () =>
    run(async () => {
      setDone('');
      const now = new Date().toISOString();
      const reason = why.trim();

      await scope.change(
        rest.map(({ id }) => ({
          kind: 'person',
          id,
          set: lets
            ? { blocked_at: null, blocked_why: t`Let in again: ${reason}` }
            : { blocked_at: now, blocked_why: reason || null },
        })),
      );
      setWhy('');
      setDone(
        lets
          ? plural(rest.length, {
              one: 'They get mailings again.',
              other: '# people get mailings again.',
            })
          : plural(rest.length, {
              one: 'They get no more mailings.',
              other: '# people get no more mailings.',
            }),
      );
    });

  return (
    <MailPanel aria-label={t`Automatic mailings`}>
      <h2>{t`Automatic mailings`}</h2>
      {(unread ?? sorry) && <p role="alert">{unread ?? sorry}</p>}
      {one ? (
        <p>
          <strong>{one.name || t`No name`}</strong>:{' '}
          {one.blocked_at
            ? t`no automatic mailings since ${day(one.blocked_at)}`
            : t`automatic mailings are allowed`}
          {one.blocked_why ? ` (${one.blocked_why})` : ''}
        </p>
      ) : (
        <p>{t`${people.length} people are picked, and ${stopped.length} of them are stopped already.`}</p>
      )}
      {answer && missing > 0 && (
        <p role="alert">{t`${missing} of those you picked cannot be read by you, and are left as they are.`}</p>
      )}
      <p className="muted">{t`Then they get no newsletters and nothing else that goes to many. Personal mail still goes, with a warning.`}</p>
      {answer?.other &&
        (answer.other.stopped_at || answer.other.newsletters !== 'yes') && (
          <>
            <h3>{t`What else stands in the way`}</h3>
            <ul>
              {answer.other.stopped_at && (
                <li>{t`Nothing is sent to the address: ${whyStopped(answer.other.stopped_why)}`}</li>
              )}
              {answer.other.newsletters !== 'yes' && (
                <li>{t`Has not said yes to newsletters`}</li>
              )}
            </ul>
          </>
        )}
      <label className="field">
        {lets
          ? t`Why do they get mailings again? (needed)`
          : t`Reason (if you like)`}
        <textarea
          rows={2}
          maxLength={500}
          value={why}
          onChange={({ target: { value } }) => setWhy(value)}
        />
      </label>
      <div className="actions">
        <button
          type="button"
          className="primary"
          disabled={busy || people.length === 0 || (lets && !why.trim())}
          onClick={() => void save()}
        >
          {lets
            ? t`Allow again`
            : rest.length > 1
              ? t`Stop mailings to ${rest.length}`
              : t`Stop automatic mailings`}
        </button>
      </div>
      {lets && (
        <p className="muted">{t`This only lifts what a colleague has stopped. What the person has said, and bounces, stay as they are.`}</p>
      )}
      {done && <p role="status">{done}</p>}
    </MailPanel>
  );
}
