import { useLingui } from '@lingui/react/macro';
import { IconFilterOff, IconPlus } from 'twenty-ui/icon';

import { RecordIndexEmptyStateDisplay } from '@/object-record/record-index/components/RecordIndexEmptyStateDisplay';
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

  if (trashed) {
    return (
      <RecordIndexEmptyStateDisplay
        animatedPlaceholderType="noDeletedRecord"
        title={t`No Deleted ${objectLabelSingular} found`}
        subTitle={t`No deleted records matching the filter criteria were found.`}
        ButtonIcon={IconFilterOff}
        buttonTitle={t`Remove Deleted filter`}
        onButtonClick={() => tryOut({ trashed: false })}
      />
    );
  }
  const isWhole = view.ask.where === undefined && words === '';
  return (
    <RecordIndexEmptyStateDisplay
      animatedPlaceholderType={isWhole ? 'noRecord' : 'noMatchRecord'}
      title={isWhole ? t`Add your first ${objectLabelSingular}` : t`No ${objectLabelSingular} found`}
      subTitle={
        mayMake
          ? isWhole
            ? t`Use our API or add your first ${objectLabelSingular} manually`
            : t`No records matching the filter criteria were found.`
          : t`You are not allowed to create records for this object`
      }
      {...(mayMake && { ButtonIcon: IconPlus, buttonTitle: t`Add a ${objectLabelSingular}`, onButtonClick: () => void makeNew(kind, view.ask.where) })}
    />
  );
};
