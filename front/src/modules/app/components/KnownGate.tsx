import { Outlet } from 'react-router-dom';

import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { standingState } from '~/areas/signin/standing';
import { UserOrMetadataLoader } from '~/loading/components/UserOrMetadataLoader';

/** Lets nothing be drawn before the server has said who it is, and what there is for them. */
export const KnownGate = () =>
  useAtomStateValue(standingState) === 'asking' ? (
    <UserOrMetadataLoader />
  ) : (
    <Outlet />
  );
