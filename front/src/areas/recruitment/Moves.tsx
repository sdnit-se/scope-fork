import { useLingui } from '@lingui/react/macro';
import { Link } from 'react-router-dom';
import { scope, useAnswer } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { IconHistory } from 'twenty-ui/icon';

import { fieldOf, useKind } from '@/records/kinds';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { ReceivedTime } from '@/website-forms/SubmissionParts';
import { Panel } from '~/areas/Panel';
import { word } from '~/areas/word';

/** The latest changes of stage, whichever application they are of. */
export default function Moves() {
  const { t } = useLingui();
  const { answer } = useAnswer(
    () => scope.act('application.moves', {}).then(({ answer: one }) => one),
    'moves',
  );
  const stages = fieldOf(useKind('application'), 'stage')?.choices;
  const stageName = (stage?: string | null) => {
    const choice = stages?.find(({ is }) => is === stage);
    return choice ? word(choice.words ?? choice.is) : '–';
  };

  return (
    <PageCardLayout
      header={
        <PageCardHeader
          title={t`Latest changes of stage`}
          icon={<IconHistory size={18} />}
        />
      }
    >
      <Panel>
        {answer?.moves.length === 0 && (
          <p className="muted">{t`No application has moved yet.`}</p>
        )}
        <ol>
          {answer?.moves.map(({ n, at, application, name, was, now, who }) => (
            <li key={n}>
              <Link
                to={getAppPath(AppPath.RecordShowPage, {
                  objectNameSingular: 'application',
                  objectRecordId: application,
                })}
              >
                {name || t`Without a name`}
              </Link>{' '}
              {stageName(was)} → <strong>{stageName(now)}</strong>{' '}
              <small>
                {who} <ReceivedTime value={at} exact />
              </small>
            </li>
          ))}
        </ol>
      </Panel>
    </PageCardLayout>
  );
}
