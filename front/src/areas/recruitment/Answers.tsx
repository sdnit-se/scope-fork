import { useLingui } from '@lingui/react/macro';
import { Fragment } from 'react';
import { useParams } from 'react-router-dom';
import { type Id, scope, useAnswer } from 'scope';

import { ReceivedTime } from '@/website-forms/SubmissionParts';
import { Panel } from '~/areas/Panel';
import { word } from '~/areas/word';

/** What an applicant wrote on the website. */
export default function Answers() {
  const { t } = useLingui();
  const { id = '' } = useParams<{ id: Id }>();
  const { answer, sorry } = useAnswer(
    () =>
      scope
        .act('application.answers', { application: id })
        .then(({ answer: one }) => one),
    id,
  );
  const answers = answer?.answers;
  const written = (value: unknown): string => {
    if (typeof value === 'boolean') return value ? t`Yes` : t`No`;
    if (Array.isArray(value)) return value.map(written).join(', ');
    return typeof value === 'string' ? value : JSON.stringify(value);
  };

  return (
    <Panel>
      <p className="muted">{t`Only those who were given confidential recruitment by name read this. It stands in no note, task or search.`}</p>
      {sorry && <p role="alert">{word(sorry)}</p>}
      {answer && !answers && (
        <p className="notice">{t`This application did not come from the website, so there is nothing to show.`}</p>
      )}
      {answers && (
        <>
          <p>
            {answers.form} · <ReceivedTime value={answers.received} exact />
            {answers.page && ` · ${answers.page}`}
          </p>
          <dl>
            {Object.entries(answers.said as Record<string, unknown>).map(
              ([name, value]) => (
                <Fragment key={name}>
                  <dt>{name}</dt>
                  <dd>{written(value)}</dd>
                </Fragment>
              ),
            )}
          </dl>
          <p className="muted">{t`The website sends no CVs or other files.`}</p>
          {answers.withheld.length > 0 && (
            <small>
              {t`Not shown, since the website put it there for itself`}:{' '}
              {answers.withheld.join(', ')}
            </small>
          )}
        </>
      )}
    </Panel>
  );
}
