import { useLocation } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { HeadlessEngineCommandWrapperEffect } from '@/command-menu-item/engine-command/components/HeadlessEngineCommandWrapperEffect';
import { useHeadlessCommandContextApi } from '@/command-menu-item/engine-command/hooks/useHeadlessCommandContextApi';
import { useNeighbours } from '@/records/neighbours';
import { useNavigate } from 'react-router-dom';

/** Goes to the record after this one in the list that the reader came from, on the same tab. */
export const NavigateToNextRecordSingleRecordCommand = () => {
  const { objectMetadataItem, selectedRecords } =
    useHeadlessCommandContextApi();
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const kind = objectMetadataItem?.nameSingular ?? '';
  const { isKnown, after } = useNeighbours(kind, selectedRecords[0]?.id ?? '');

  return (
    <HeadlessEngineCommandWrapperEffect
      ready={isKnown}
      execute={() => {
        if (after === undefined) return;
        navigate(
          `${getAppPath(AppPath.RecordShowPage, {
            objectNameSingular: kind,
            objectRecordId: after,
          })}${search}${hash}`,
        );
      }}
    />
  );
};
