import { useLingui } from '@lingui/react/macro';
import { useParams } from 'react-router-dom';
import { type Id, type Kinds, scope, useAnswer, useFind } from 'scope';
import { Button } from 'twenty-ui/primitives';

import { fieldOf, useKind } from '@/records/kinds';
import { ReceivedTime } from '@/website-forms/SubmissionParts';
import { Panel, useDoing } from '~/areas/Panel';
import { useUnsent } from '~/areas/unsent';
import { word } from '~/areas/word';

type Case = Pick<
  Kinds['application'],
  | 'stage'
  | 'keeping'
  | 'closed_at'
  | 'kept_until'
  | 'closed_on'
  | 'confirmed_at'
>;

/** What holds for the case now, and what somebody has to do. */
const useWhy = () => {
  const { t, i18n } = useLingui();

  return ({ stage, keeping, closed_at, kept_until, confirmed_at }: Case) => {
    const closed = closed_at ? i18n.date(closed_at) : '';
    const until = kept_until ? i18n.date(kept_until) : '';
    const why = {
      open: t`This case is open and is kept. See to it that it has a next review.`,
      held: t`This case is on legal hold. Nothing of it is erased until the hold is lifted.`,
      check: confirmed_at
        ? t`Nobody knows when this case was closed. Write the day. Nothing is erased until then.`
        : t`This case is from the old program, which could miss a change of stage. Look through the changes below, and confirm that every closing and reopening is there. Nothing is erased until then.`,
      unset: t`Closed on ${closed}. Nobody has said how long a closed case is kept, so nothing is erased.`,
      kept: t`Closed on ${closed}, and kept as evidence until ${until}.`,
      over: t`The time was over on ${until}. The confidential notes are erased by themselves. Erase the application, and the person too unless there is another reason to keep them.`,
    }[keeping ?? 'open'];

    return stage === 'hired'
      ? `${why} ${t`Of somebody who was hired only what the employment needs, such as agreed terms and start date, goes to HR. Notes from interviews, references and CVs do not.`}`
      : why;
  };
};

/** It saves on its own, or that would switch off the button that somebody goes to straight from it, and the press would be lost. */
const ClosedOn = ({ id, day }: { id: Id; day: string }) => {
  const { t } = useLingui();
  const { sorry, does } = useDoing();

  return (
    <>
      <label className="field">
        {t`Closed on, before it came here`}
        <input
          type="date"
          defaultValue={day}
          onBlur={({ target: { value } }) =>
            value !== day &&
            void does(() =>
              scope.set(
                'application',
                id,
                { closed_on: value || null },
                { closed_on: day || null },
              ),
            )
          }
        />
      </label>
      {sorry && <p role="alert">{sorry}</p>}
    </>
  );
};

/** How long an application is kept, with what that comes from: its stages, a day that somebody wrote, and a legal hold. */
const CaseOf = ({ id }: { id: Id }) => {
  const { t } = useLingui();
  const [reason, setReason] = useUnsent(`hold of ${id}`);
  const { busy, sorry, does } = useDoing();
  const why = useWhy();
  const one = useFind('application', {
    fields: [
      'stage',
      'keeping',
      'closed_at',
      'kept_until',
      'closed_on',
      'confirmed_at',
    ],
    where: { field: 'id', is: id },
  })?.[0];
  const mayLift = useKind('hold')?.may.includes('trash') === true;
  const holds = useFind('hold', {
    fields: ['why', 'made_at', 'made_by'],
    where: { field: 'held', is: id },
  });
  const { answer } = useAnswer(
    () =>
      scope.act('changes', { record: id }).then(({ answer: { changes } }) => ({
        changes: changes.filter(
          ({ now }) => typeof now === 'object' && now !== null && 'stage' in now,
        ),
        rests: ['application'],
      })),
    id,
  );
  const stages = fieldOf(useKind('application'), 'stage')?.choices;
  const mayConfirm = useKind('sealed') !== undefined;
  const stageName = (of: unknown) => {
    const stage = (of as { stage?: string | null } | undefined)?.stage;
    const choice = stages?.find(({ is }) => is === stage);
    return choice ? word(choice.words ?? choice.is) : '–';
  };

  if (!one) return null;

  return (
    <Panel aria-busy={busy}>
      <p className={one.keeping === 'open' ? undefined : 'notice'}>
        {why(one)}
      </p>
      {(one.keeping === 'check' || one.closed_on) && (
        <ClosedOn id={id} day={one.closed_on ?? ''} />
      )}
      {sorry && <p role="alert">{sorry}</p>}
      <h3>{t`Changes of stage`}</h3>
      {answer?.changes.length === 0 && (
        <p className="muted">{t`Nothing is known of any change.`}</p>
      )}
      <ol>
        {answer?.changes.map(({ n, at, who, via, was, now }) => (
          <li key={n}>
            {stageName(was)} → <strong>{stageName(now)}</strong>{' '}
            <small>
              {[who, via].filter(Boolean).join(' · ')}{' '}
              <ReceivedTime value={at} exact />
            </small>
          </li>
        ))}
      </ol>
      {one.keeping === 'check' &&
        !one.confirmed_at &&
        (mayConfirm ? (
          <Button
            color="accent"
            variant="solid"
            disabled={busy}
            onClick={() =>
              void does(() => scope.act('case.confirm', { application: id }))
            }
          >{t`Every change is there: confirm`}</Button>
        ) : (
          <p className="muted">{t`Somebody who was given confidential recruitment by name can confirm it.`}</p>
        ))}
      <h3>{t`Legal hold`}</h3>
      {holds?.map((hold) => (
        <div key={hold.id}>
          <p className="long">{hold.why}</p>
          <small>
            {hold.made_by?.name}{' '}
            <ReceivedTime value={hold.made_at ?? ''} exact />
          </small>
          {mayLift && (
            <div className="actions">
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  void does(() =>
                    scope.change([{ kind: 'hold', id: hold.id, trash: true }]),
                  )
                }
              >{t`Lift the hold`}</Button>
            </div>
          )}
        </div>
      ))}
      {holds?.length === 0 && (
        <>
          <label className="field">
            {t`Why it is held and who asked for it, with nothing about the candidate`}
            <input
              value={reason}
              disabled={busy}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <Button
            disabled={busy || !reason.trim()}
            onClick={() =>
              void does(async () => {
                await scope.make('hold', { held: id, why: reason.trim() });
                setReason('');
              })
            }
          >{t`Put on legal hold`}</Button>
        </>
      )}
    </Panel>
  );
};

export default function CasePage() {
  const { id = '' } = useParams<{ id: Id }>();
  return <CaseOf key={id} id={id} />;
}
