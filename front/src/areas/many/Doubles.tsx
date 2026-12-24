import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { useParams } from 'react-router-dom';
import { scope, useAnswer } from 'scope';
import { SidePanelPages } from 'twenty-shared/types';
import { IconArrowMerge } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives';
import { v4 } from 'uuid';

import { targetState } from '@/lists/many/target';
import { useSay } from '@/lists/useSay';
import { RecordChip } from '@/object-record/components/RecordChip';
import { fieldOf, useKind } from '@/records/kinds';
import { useSorry } from '@/records/useSave';
import { useNavigateSidePanel } from '@/side-panel/hooks/useNavigateSidePanel';
import { PageCardHeader } from '@/ui/layout/page/components/PageCardHeader';
import { PageCardLayout } from '@/ui/layout/page/components/PageCardLayout';
import { PageTitle } from '@/ui/utilities/page-title/components/PageTitle';
import { word } from '~/areas/word';

import { list, page } from './styles';

/** Records of a kind that may be the same, two by two and the likeliest first. Whoever merges them chooses which one stays. */
export default function Doubles() {
  const { kind: name = '' } = useParams();
  const kind = useKind(name);
  const store = useStore();
  const { navigateSidePanel } = useNavigateSidePanel();
  const { answer, sorry } = useAnswer(
    () => scope.act('alike', { kind: name }).then(({ answer }) => answer),
    `alike ${name}`,
  );
  const merge = (ids: string[]) => {
    store.set(targetState, { kind: name, ids, trashed: false, count: 2 });
    navigateSidePanel({
      page: SidePanelPages.MergeRecords,
      pageTitle: t`Merge records`,
      pageIcon: IconArrowMerge,
      pageId: v4(),
    });
  };
  const say = useSay();
  const sayWhy = useSorry();
  const keepApart = async (one: string, other: string) => {
    try {
      const { id: call } = await scope.make('unlike', { one, other });
      say(t`They will not be named as doubles again.`, () => scope.act('undo', { call }).catch((error) => sayWhy(error)));
    } catch (error) {
      sayWhy(error);
    }
  };
  const words = kind ? word(kind.words) : '';

  return (
    <PageCardLayout
      header={
        <PageCardHeader
          icon={<IconArrowMerge size={18} />}
          title={t`Likely doubles: ${words}`}
        />
      }
    >
      <PageTitle title={t`Likely doubles: ${words}`} />
      <div className={page}>
        {sorry && <p role="alert">{sorry}</p>}
        {answer?.pairs.length === 0 && <p>{t`Nothing here seems to be the same.`}</p>}
        <ul className={list}>
          {answer?.pairs.map(({ one, other, names, why }) => (
            <li key={`${one} ${other}`}>
              <span>
                {[one, other].map((id, at) => (
                  <RecordChip
                    key={id}
                    objectNameSingular={name}
                    record={{ id, name: names[at], __typename: name }}
                  />
                ))}
              </span>
              <small>
                {t`Same ${why
                  .map((field) => word(fieldOf(kind, field)?.words ?? field).toLocaleLowerCase())
                  .join(', ')}`}
              </small>
              <Button size="sm" onClick={() => merge([one, other])}>
                {t`Merge them`}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void keepApart(one, other)}>
                {t`Not the same`}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </PageCardLayout>
  );
}
