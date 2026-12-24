import { Navigate, useLocation, useParams } from 'react-router-dom';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { nameNow } from '@/records/oldNames';
import { RecordFrame } from '@/records/page/RecordFrame';

/** The page of a record: `/object/{kind}/{id}`, also with a name that the kind had before. */
export const RecordShowPage = () => {
  const { search, hash } = useLocation();
  const { objectNameSingular = '', objectRecordId = '' } = useParams();
  const kind = nameNow(objectNameSingular);

  return kind === objectNameSingular ? (
    <RecordFrame kindName={kind} id={objectRecordId} />
  ) : (
    <Navigate
      replace
      to={`${getAppPath(AppPath.RecordShowPage, {
        objectNameSingular: kind,
        objectRecordId,
      })}${search}${hash}`}
    />
  );
};
