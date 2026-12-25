import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { type Id, scope, useAnswer } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { counted, whyNot } from '~/areas/audience/why';
import { MailPanel, useOneAtATime } from '~/areas/mail/MailPanel';
import { word } from '~/areas/word';

const on = async (list: Id) => {
  const { answers } = await scope.call([
    { do: 'find', with: { kind: 'list', fields: ['name', 'view'], where: { field: 'id', is: list } } },
    { do: 'kinds', with: {} },
  ]);
  const { rows, rests } = answers[0];
  const said = await scope.act('audience', { list }).then(
    ({ answer }) => ({ answer }),
    (error: Error) => ({ refused: error.message }),
  );
  const view = rows[0]?.view as { id: Id; name: string } | null | undefined;
  // One that follows a view has nobody who can be taken off by hand.
  const picked =
    view === null
      ? await scope.find('listed', { fields: ['person'], where: { field: 'list', is: list }, limit: 2000 })
      : { rows: [] };

  return {
    name: rows[0]?.name as string | undefined,
    view,
    people: 'answer' in said ? said.answer.people : [],
    refused: 'refused' in said ? said.refused : undefined,
    placeOf: Object.fromEntries(
      picked.rows.map(({ id, person }) => [person?.id, id]),
    ) as Record<Id, Id>,
    may: ['make', 'trash'].every((one) =>
      answers[1].kinds
        .find(({ name }: { name: string }) => name === 'listed')
        ?.may.includes(one),
    ),
    rests: [...('answer' in said ? said.answer.rests : []), ...rests, 'listed', 'person', 'view'],
  };
};

type Found = { id: Id; name: string | null; email: string | null };

/** Beside a mailing list: who is on it, whether a newsletter would reach them now or why not, and putting people on and taking them off. */
export default function Members() {
  const { id = '' } = useParams();
  const { t } = useLingui();
  const { answer, sorry: unread } = useAnswer(() => on(id), id);
  const { busy, sorry, run } = useOneAtATime();
  const [words, setWords] = useState('');
  const [found, setFound] = useState<Found[]>();
  const [done, setDone] = useState('');

  const search = () =>
    run(async () => {
      setDone('');
      const has = words.trim();
      if (!has) return setFound(undefined);
      const { rows } = await scope.find('person', {
        fields: ['name', 'email'],
        where: { any: [{ field: 'name', has }, { field: 'email', has }] },
        order: ['name'],
        limit: 20,
      });
      setFound(rows);
    });
  const add = ({ id: person, name, email }: Found) =>
    run(async () => {
      setDone('');
      await scope.make('listed', { list: id, person });
      const who = name || email || t`No name`;
      setDone(t`${who} is on the list now`);
    });
  const take = (place: Id, who: string) =>
    run(async () => {
      setDone('');
      await scope.change([{ kind: 'listed', id: place, trash: true }]);
      setDone(t`${who} is off the list`);
    });

  const people = answer?.people ?? [];
  const reached = people.filter(({ newsletter }) => !newsletter).length;
  const isOn = new Set(people.map((one) => one.id));
  const title = answer?.name ?? t`Mailing list`;

  return (
    <MailPanel aria-label={t`Who is on the list`}>
      <h2>{title}</h2>
      {(unread ?? sorry) && <p role="alert">{unread ?? sorry}</p>}
      {answer?.refused && <p role="alert">{word(answer.refused)}</p>}
      {answer && !answer.refused && (
        <p>
          {answer.view
            ? t`They come from the view ${answer.view.name}.`
            : null}{' '}
          {counted(people.length, reached)}
        </p>
      )}
      {answer?.view === null && (
        <>
          <h3>{t`Put people on it`}</h3>
          <form
            className="actions"
            onSubmit={(event) => {
              event.preventDefault();
              void search();
            }}
          >
            <input
              style={{ flex: 1, width: 'auto' }}
              aria-label={t`Search people`}
              placeholder={t`Name or mail address`}
              maxLength={200}
              disabled={!answer.may}
              value={words}
              onChange={({ target }) => setWords(target.value)}
            />
            <button type="submit" disabled={busy || !answer.may}>{t`Search`}</button>
          </form>
          {found?.length === 0 && <p>{t`Nobody fits the search.`}</p>}
          <ul>
            {found?.map((one) => {
              const who = one.name || one.email || t`No name`;

              return (
                <li key={one.id} style={LINE}>
                  <span>
                    {one.name || t`No name`}{' '}
                    <small>{one.email ?? t`Has no mail address`}</small>
                  </span>
                  <button
                    type="button"
                    style={{ flex: 'none' }}
                    aria-label={t`Put ${who} on the list`}
                    disabled={busy || !answer.may || isOn.has(one.id)}
                    onClick={() => void add(one)}
                  >
                    {isOn.has(one.id) ? t`Is on it` : t`Add`}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {done && <p role="status">{done}</p>}
      <h3>{t`On the list`}</h3>
      {answer && people.length === 0 && !answer.refused && (
        <p className="muted">{t`Nobody.`}</p>
      )}
      <ul>
        {people.map((one, at) => {
          const who = one.name || one.email || t`No name`;
          const place = one.id && answer?.placeOf[one.id];

          return (
            <li key={one.id ?? at} data-row={one.id} style={LINE}>
              <span>
                {one.id ? (
                  <Link
                    style={{ color: 'inherit' }}
                    to={getAppPath(AppPath.RecordShowPage, {
                      objectNameSingular: 'person',
                      objectRecordId: one.id,
                    })}
                  >
                    {who}
                  </Link>
                ) : (
                  t`Somebody`
                )}{' '}
                {one.name && one.email && <small>{one.email}</small>}
                <small style={{ display: 'block' }}>
                  {one.newsletter ? whyNot(one.newsletter) : t`Gets newsletters`}
                </small>
              </span>
              {place && (
                <button
                  type="button"
                  style={{ flex: 'none' }}
                  aria-label={t`Take ${who} off the list`}
                  disabled={busy || !answer?.may}
                  onClick={() => void take(place, who)}
                >{t`Take off`}</button>
              )}
            </li>
          );
        })}
      </ul>
    </MailPanel>
  );
}

const LINE = {
  alignItems: 'center',
  display: 'flex',
  gap: 8,
  justifyContent: 'space-between',
} as const;
