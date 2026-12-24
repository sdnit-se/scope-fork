import { useLingui } from '@lingui/react/macro';
import { Link, useParams } from 'react-router-dom';
import { type Id, useFind } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import {
  formName,
  ReceivedTime,
  SubmissionStatus,
} from '@/website-forms/SubmissionParts';
import { Panel } from '~/areas/Panel';
import { word } from '~/areas/word';

/** The last twenty forms that somebody has sent from the website, and what became of each. Job applications are not here. */
export default function FormsOfPerson() {
  const { t } = useLingui();
  const { id = '' } = useParams<{ id: Id }>();
  const forms = useFind('submission', {
    fields: ['form', 'state', 'received', 'message', 'event', 'why', 'deal'],
    where: {
      all: [
        { field: 'person', is: id },
        { field: 'form.sort', not: 'application' },
      ],
    },
    order: ['-received'],
    limit: 20,
  });

  return (
    <Panel>
      {forms?.length === 0 && (
        <p className="muted">{t`They have sent no forms.`}</p>
      )}
      <ul>
        {forms?.map((one) => (
          <li key={one.id}>
            <Link
              to={getAppPath(AppPath.FormSubmission, { submissionId: one.id })}
            >
              {formName(one)}
            </Link>{' '}
            <SubmissionStatus state={one.state} />{' '}
            <small>
              <ReceivedTime value={one.received ?? ''} exact />
            </small>
            {(one.message || one.event) && (
              <p className="long">{one.message || one.event}</p>
            )}
            {one.why && <p className="muted">{word(one.why)}</p>}
            {one.deal && (
              <Link
                to={getAppPath(AppPath.RecordShowPage, {
                  objectNameSingular: 'deal',
                  objectRecordId: one.deal.id,
                })}
              >
                {one.deal.name}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
