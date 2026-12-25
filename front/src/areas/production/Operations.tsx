import { css } from '@linaria/core';
import { i18n } from '@lingui/core';
import { plural, t } from '@lingui/core/macro';
import { useEffect, useState } from 'react';
import { type Job, scope, sentence, useAnswer } from 'scope';
import { Section } from 'twenty-ui/components/layout';
import { useToast } from 'twenty-ui/components/feedback';
import { Status } from 'twenty-ui/primitives/data-display';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { PlannedPause } from '~/areas/production/PlannedPause';
import { Told } from '~/areas/production/Told';
import { word } from '~/areas/word';

/** A day and a time as the reader writes them. */
const moment = (iso: string) =>
  new Date(iso).toLocaleString(i18n.locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

/** Bytes in words that say how much it is. */
const size = (bytes: number) => {
  const step = Math.min(3, Math.floor(Math.log10(Math.max(bytes, 1)) / 3));

  return `${(bytes / 1000 ** step).toLocaleString(i18n.locale, { maximumFractionDigits: 1 })} ${['B', 'kB', 'MB', 'GB'][step]}`;
};

const HOUR = 3_600_000;

/** What the work is called. An operation says it in its own words when somebody has given them. */
const called = ({ does }: Job) => word(does);

const Operations = () => {
  const [revision, setRevision] = useState('');
  const standing = useAnswer(
    () =>
      scope
        .act('production.look', {})
        .then(({ answer }) => ({ ...answer, rests: ['*'], areas: answer.rests })),
    'production.look',
  );
  const [turn, setTurn] = useState(0);
  const jobs = useAnswer(
    () => scope.act('jobs', {}).then(({ answer }) => ({ ...answer, rests: ['*'] })),
    `jobs ${turn}`,
  );
  const { enqueueToast } = useToast();

  useEffect(() => {
    void fetch('/version')
      .then((answer) => answer.json())
      .then((version: { revision: string }) => setRevision(version.revision))
      .catch(() => setRevision(''));
  }, []);

  const press = (does: 'job.again' | 'job.drop', job: string) => () =>
    void scope
      .act(does, { job })
      .then(() => setTurn((before) => before + 1))
      .catch((error) =>
        enqueueToast({ status: 'error', children: word(sentence(error)) }),
      );

  const now = standing.answer;
  const late =
    now && (!now.backup || Date.now() - Date.parse(now.backup) > 2 * HOUR);
  const trouble = jobs.answer?.jobs.filter(({ state }) =>
    ['unsure', 'stopped'].includes(state),
  );
  const others = jobs.answer?.jobs.filter(
    ({ state }) => !['unsure', 'stopped'].includes(state),
  );

  return (
    <SettingsPageLayout
      title={t`Running Scope`}
      links={[{ children: t`Workspace` }, { children: t`Running Scope` }]}
    >
      <SettingsPageContainer>
        <Told className={list} />
        <Section.Root>
          <Section.Header
            title={t`How Scope stands`}
            description={
              standing.sorry ?? t`The program, its records and their backup`
            }
          />
          {now && (
            <dl className={facts}>
              <dt>{t`Backup`}</dt>
              <dd>
                <Status color={late ? 'red' : 'green'}>
                  {now.backup
                    ? moment(now.backup)
                    : t`Nobody has told of one yet`}
                </Status>
                {now.backup_bytes ? ` ${size(now.backup_bytes)}` : ''}
              </dd>
              <dt>{t`Records`}</dt>
              <dd>
                {now.records.toLocaleString(i18n.locale)}, {size(now.bytes)}
              </dd>
              <dt>{t`Version`}</dt>
              <dd>
                <code>{revision.slice(0, 10) || t`Not known`}</code>
              </dd>
              {now.areas.length > 0 && (
                <>
                  <dt>{t`Still done by the old program`}</dt>
                  <dd>
                    {now.areas.join(', ')}
                    {now.copied &&
                      ` (${t`last copied ${moment(now.copied)}`})`}
                  </dd>
                </>
              )}
            </dl>
          )}
        </Section.Root>
        <Section.Root>
          <Section.Header
            title={t`Work that needs somebody`}
            description={
              jobs.sorry ??
              t`What Scope does by itself, and could not do. Try again when the reason is gone. What nobody knows the end of may have been done already, so look first.`
            }
          />
          {trouble?.length === 0 && (
            <p className={quiet}>{t`Nothing. Everything has gone as it should.`}</p>
          )}
          <ul className={list}>
            {trouble?.map((job) => (
              <li key={job.id} data-row={job.id}>
                <div>
                  <strong>{called(job)}</strong>{' '}
                  <Status color={job.state === 'unsure' ? 'orange' : 'red'}>
                    {job.state === 'unsure'
                      ? t`Nobody knows how it ended`
                      : t`It has stopped`}
                  </Status>
                  <p>
                    {job.why} {plural(job.tries, { one: '# try', other: '# tries' })}
                    {', '}
                    {moment(job.at)}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={press('job.again', job.id)}
                >{t`Try again`}</Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={press('job.drop', job.id)}
                >{t`Leave it`}</Button>
              </li>
            ))}
          </ul>
          {others && others.length > 0 && (
            <details className={quiet}>
              <summary>
                {plural(others.length, {
                  one: '# more waits for its time',
                  other: '# more wait for their time',
                })}
              </summary>
              <ul className={list}>
                {others.map((job) => (
                  <li key={job.id}>
                    <div>
                      {called(job)}
                      <p>
                        {job.state === 'under way'
                          ? t`Under way`
                          : job.due && moment(job.due)}
                        {job.why && ` · ${job.why}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Section.Root>
        <PlannedPause />
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
};

export default Operations;

const facts = css`
  display: grid;
  font-size: ${theme.font.size.md};
  gap: 8px 24px;
  grid-template-columns: max-content minmax(0, 1fr);
  margin: 0;
  & dt {
    color: ${theme.font.color.tertiary};
  }
  & dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
`;

const quiet = css`
  color: ${theme.font.color.tertiary};
  margin: 0;
  & summary {
    cursor: pointer;
    padding: 8px 0;
  }
`;

const list = css`
  list-style: none;
  margin: 0;
  padding: 0;
  & li {
    align-items: center;
    border-bottom: 1px solid ${theme.border.color.light};
    display: flex;
    gap: 8px;
    padding: 10px 0;
  }
  & li > div {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  & p {
    color: ${theme.font.color.tertiary};
    font-size: ${theme.font.size.sm};
    margin: 4px 0 0;
  }
`;
