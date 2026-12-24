import { useLingui } from '@lingui/react/macro';
import { IconFilterOff, IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';

import { AnimatedPlaceholder } from '@/ui/feedback/empty-state/components/AnimatedPlaceholder/AnimatedPlaceholder';
import { EmptyState } from '@/ui/feedback/empty-state/components/EmptyState';
import { useList } from '@/lists/useList';
import { useNew } from '@/lists/useNew';
import { word } from '~/areas/word';

/** What a list says when nothing fits, with the way on from there. */
export const Empty = () => {
  const { t } = useLingui();
  const { kind, trashed, view, words, tryOut } = useList();
  const makeNew = useNew();
  const objectLabelSingular = word(kind.single ?? kind.words);
  const mayMake = kind.may.includes('make');

  const isWhole = view.ask.where === undefined && words === '';
  const [picture, title, text] = trashed
    ? ['noDeletedRecord' as const, t`No Deleted ${objectLabelSingular} found`, t`No deleted records matching the filter criteria were found.`]
    : isWhole
      ? ['noRecord' as const, t`Add your first ${objectLabelSingular}`, t`Use our API or add your first ${objectLabelSingular} manually`]
      : ['noMatchRecord' as const, t`No ${objectLabelSingular} found`, t`No records matching the filter criteria were found.`];

  return (
    <EmptyState.Root>
      <AnimatedPlaceholder type={picture} />
      <EmptyState.Content>
        <EmptyState.Title>{title}</EmptyState.Title>
        <EmptyState.Description>{trashed || mayMake ? text : t`You are not allowed to create records for this object`}</EmptyState.Description>
      </EmptyState.Content>
      {trashed ? (
        <Button variant="outline" startIcon={<IconFilterOff />} onClick={() => tryOut({ trashed: false })}>{t`Remove Deleted filter`}</Button>
      ) : (
        mayMake && <Button variant="outline" startIcon={<IconPlus />} onClick={() => void makeNew(kind, view.ask.where)}>{t`Add a ${objectLabelSingular}`}</Button>
      )}
    </EmptyState.Root>
  );
};
