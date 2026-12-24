import { Outlet } from 'react-router-dom';

import { PreComputedChipGeneratorsProvider } from '@/object-metadata/components/PreComputedChipGeneratorsProvider';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { standingState } from '~/areas/signin/standing';
import { UserOrMetadataLoader } from '~/loading/components/UserOrMetadataLoader';

export const MinimalMetadataGate = () => {
  if (useAtomStateValue(standingState) === 'asking')
    return <UserOrMetadataLoader />;

  return (
    <PreComputedChipGeneratorsProvider>
      <Outlet />
    </PreComputedChipGeneratorsProvider>
  );
};
