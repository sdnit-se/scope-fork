import { t } from '@lingui/core/macro';
import { type Kind, scope } from 'scope';
import { IconRefresh } from 'twenty-ui/icon';

import { InformationBanner } from '@/information-banner/components/InformationBanner';
import { useSorry } from '@/records/useSave';
import { type Row } from '@/records/values';

/** Says that a record is in the trash, and takes it back for whoever may. */
export const Trashed = ({ kind, row }: { kind: Kind; row: Row }) => {
  const sorry = useSorry();

  return (
    <InformationBanner
      componentInstanceId="record-in-the-trash"
      status="error"
      message={t`This record has been deleted`}
      {...(kind.may.includes('trash') && {
        buttonTitle: t`Restore`,
        buttonIcon: IconRefresh,
        buttonOnClick: () =>
          void scope
            .change([{ kind: kind.name, id: row.id, trash: false }])
            .catch((error) => sorry(error, kind.name)),
      })}
    />
  );
};
