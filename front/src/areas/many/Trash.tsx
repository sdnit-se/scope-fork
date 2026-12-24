import { i18n } from '@lingui/core';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { Link } from 'react-router-dom';
import { type Kind, scope, useAnswer } from 'scope';

import { INNER, kindsState, many } from '@/records/kinds';
import { SettingsPageLayout } from '@/settings/components/layout/SettingsPageLayout';
import { SettingsPageContainer } from '@/settings/components/SettingsPageContainer';
import { word } from '~/areas/word';
import { list } from './styles';

type Lying = { kind: Kind; count: number; since: string };

/** People come first, since to keep somebody in the trash for ever is to keep them. */
const PEOPLE = ['person', 'application'];
const byAge = (a: Lying, b: Lying) =>
  Number(PEOPLE.includes(b.kind.name)) - Number(PEOPLE.includes(a.kind.name)) ||
  a.since.localeCompare(b.since);

/** What lies in the trash, kind by kind, those with the oldest first. Nothing leaves it by itself. */
export default function Trash() {
  const { t } = useLingui();
  const kinds = useAtomValue(kindsState).filter(
    ({ name, may }) => may.includes('trash') && !INNER.has(name),
  );
  const names = kinds.map(({ name }) => name);
  const { answer, sorry } = useAnswer(async () => {
    const { answers } = await scope.call(
      names.map((kind) => ({
        do: 'total',
        with: {
          kind,
          trashed: true,
          figures: [{ works: 'least', field: 'trashed_at' }],
        },
      })),
    );

    return {
      groups: answers.map(({ groups }) => groups[0]) as (
        { count: number; least_trashed_at: string } | undefined
      )[],
      rests: names,
    };
  }, `trash ${names}`);
  const lying = answer?.groups
    .flatMap((group, at): Lying[] =>
      group && kinds[at]
        ? [
            {
              kind: kinds[at],
              count: group.count,
              since: group.least_trashed_at,
            },
          ]
        : [],
    )
    .sort(byAge);

  return (
    <SettingsPageLayout
      title={t`Trash`}
      links={[{ children: t`Workspace` }, { children: t`Trash` }]}
    >
      <SettingsPageContainer>
        <p>{t`Nothing leaves the trash by itself. What lies here can be restored, and whoever has the right can delete it for good.`}</p>
        {sorry && <p role="alert">{sorry}</p>}
        {lying?.length === 0 && <p>{t`The trash is empty.`}</p>}
        <ul className={list}>
          {lying?.map(({ kind, count, since }) => (
            <li key={kind.name}>
              <Link to={`/objects/${many(kind.name)}?trashed&order=trashed_at`}>
                {word(kind.words)}
              </Link>
              <span>{count.toLocaleString(i18n.locale)}</span>
              <time dateTime={since}>
                {t`the oldest since ${new Date(since).toLocaleDateString(
                  i18n.locale,
                  { day: 'numeric', month: 'long', year: 'numeric' },
                )}`}
              </time>
            </li>
          ))}
        </ul>
      </SettingsPageContainer>
    </SettingsPageLayout>
  );
}
