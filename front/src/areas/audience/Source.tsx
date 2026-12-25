import { useLingui } from '@lingui/react/macro';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { type Id, scope, useAnswer } from 'scope';

import { counted } from '~/areas/audience/why';
import { MailPanel, useOneAtATime } from '~/areas/mail/MailPanel';
import { word } from '~/areas/word';

const sources = async (list: Id) => {
  const [lists, views] = await Promise.all([
    scope.find('list', { fields: ['name', 'view'], where: { field: 'id', is: list } }),
    scope.find('view', {
      fields: ['name', 'owner'],
      where: { field: 'kind', is: 'person' },
      order: ['name'],
      limit: 2000,
    }),
  ]);

  return { list: lists.rows[0], views: views.rows, rests: [...lists.rests, ...views.rests] };
};

/** Beside a mailing list: whether its people are picked by hand, or are whoever a view of people shows. */
export default function Source() {
  const { id = '' } = useParams();
  const { t } = useLingui();
  const { answer, sorry: unread } = useAnswer(() => sources(id), id);
  const { busy, sorry, run } = useOneAtATime();
  const [chosen, setChosen] = useState<string>();
  const [seen, setSeen] = useState<{ people: number; reached: number }>();
  const [isSaved, setIsSaved] = useState(false);

  const now = answer?.list?.view ?? null;
  const picked = chosen ?? now?.id ?? '';
  const byHand = t`Picked by hand`;
  const isGone =
    picked !== '' && answer?.views.every((view) => view.id !== picked);

  const look = () =>
    run(async () => {
      const { answer: audience } = await scope.act('audience', { list: id });
      setSeen({
        people: audience.people.length,
        reached: audience.people.filter(({ newsletter }) => !newsletter).length,
      });
    });
  const save = () =>
    run(async () => {
      setSeen(undefined);
      await scope.set('list', id, { view: picked || null }, { view: now?.id ?? null });
      setChosen(undefined);
      setIsSaved(true);
    });

  return (
    <MailPanel aria-label={t`Where the list gets its people`}>
      <h2>{answer?.list?.name ?? t`Mailing list`}</h2>
      <p className="muted">{t`A list can follow a view of people. Then it is whoever the view shows at that moment, and you change it by changing the view. Else it is those who were picked by hand.`}</p>
      {unread && <p role="alert">{unread}</p>}
      {sorry && <p role="alert">{sorry}</p>}
      {answer && (
        <>
          <label className="field">
            {t`Its people are`}
            <select
              value={picked}
              disabled={busy}
              onChange={({ target }) => {
                setChosen(target.value);
                setIsSaved(false);
                setSeen(undefined);
              }}
            >
              <option value="">{byHand}</option>
              {isGone && (
                <option value={picked}>{t`A view that you cannot see`}</option>
              )}
              {answer.views.map((view) => (
                <option key={view.id} value={view.id}>
                  {view.name ? word(view.name) : t`No name`}
                  {view.owner && ` · ${t`Only me`}`}
                </option>
              ))}
            </select>
          </label>
          <p>
            {t`Now:`} {now ? (now.name
              ? word(now.name)
              : t`A view that you cannot see`) : byHand}
          </p>
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={busy || isGone || picked === (now?.id ?? '')}
              onClick={() => void save()}
            >{t`Save`}</button>
            <button
              type="button"
              disabled={busy || picked !== (now?.id ?? '')}
              onClick={() => void look()}
            >{t`Count them now`}</button>
          </div>
          {seen && (
            <p role="status">{counted(seen.people, seen.reached)}</p>
          )}
          {isSaved && <p role="status">{t`Saved`}</p>}
          <p className="muted">{t`Those who were picked by hand stay with the list while it follows a view, and are back when it does not. Who may get a mail is asked when you review it.`}</p>
        </>
      )}
    </MailPanel>
  );
}
