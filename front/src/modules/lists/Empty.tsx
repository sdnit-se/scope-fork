import { t } from '@lingui/core/macro';
import { type Where } from 'scope';
import { IconFilterOff, IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';

import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { AnimatedPlaceholder } from '@/ui/feedback/empty-state/components/AnimatedPlaceholder/AnimatedPlaceholder';
import { EmptyState } from '@/ui/feedback/empty-state/components/EmptyState';
import { useTotals } from '@/lists/totals';
import { useList } from '@/lists/useList';
import { useNew } from '@/lists/useNew';
import { mayBegin } from '@/records/kinds';
import { word } from '~/areas/word';

const Add = () => {
  const { kind, view } = useList();
  const makeNew = useNew();
  const objectLabelSingular = word(kind.single ?? kind.words).toLocaleLowerCase();
  if (!mayBegin(kind)) return null;
  return <Button variant="outline" startIcon={<IconPlus />} onClick={() => void makeNew(kind, view.ask.where)}>{t`Add a ${objectLabelSingular}`}</Button>;
};

/** Says how many there are among all, so that nobody makes one that a colleague has already. */
const Wider = ({ where }: { where: Where }) => {
  const { kind, tryOut } = useList();
  const { formatNumber } = useNumberFormat();
  const total = useTotals({ kind: kind.name, where, trashed: false, columns: [] });
  const count = total?.[0]?.count ?? 0;
  if (!total) return null;
  return (
    <>
      {count > 0 && (
        <>
          <EmptyState.Description>{t`${formatNumber(count)} among all ${word(kind.words).toLocaleLowerCase()}`}</EmptyState.Description>
          <Button variant="solid" color="accent" onClick={() => tryOut({ wide: true })}>{t`Show them`}</Button>
        </>
      )}
      <Add />
    </>
  );
};

/** What a list says when nothing fits, with the way on from there. */
export const Empty = () => {
  const { trashed, view, words, wider, tryOut } = useList();
  const isWhole = view.ask.where === undefined && words.trim() === '';
  const title = trashed ? t`Nothing in the trash` : isWhole ? t`Nothing here yet` : words.trim() !== '' ? t`Nothing found for “${words.trim()}”` : t`Nothing found`;

  return (
    <EmptyState.Root>
      <AnimatedPlaceholder type={trashed ? 'noDeletedRecord' : isWhole ? 'noRecord' : 'noMatchRecord'} />
      <EmptyState.Content>
        <EmptyState.Title>{title}</EmptyState.Title>
      </EmptyState.Content>
      {trashed ? (
        <Button variant="outline" startIcon={<IconFilterOff />} onClick={() => tryOut({ trashed: false })}>{t`Hide deleted`}</Button>
      ) : wider ? (
        <Wider where={wider} />
      ) : (
        <Add />
      )}
    </EmptyState.Root>
  );
};
