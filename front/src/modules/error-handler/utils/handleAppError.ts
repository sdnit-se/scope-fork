import { checkIfItsAViteStaleChunkLazyLoadingError } from '@/error-handler/utils/checkIfItsAViteStaleChunkLazyLoadingError';
import { isStaleChunkReloadCooldownActive } from '@/error-handler/utils/isStaleChunkReloadCooldownActive';
import { storeStaleChunkReloadTimestamp } from '@/error-handler/utils/storeStaleChunkReloadTimestamp';
import { reloadWindow } from '~/utils/reloadWindow';

/** After a release the files of the one before are gone. A page that misses one is loaded again, but not over and over. */
export const handleAppError = ({ error }: { error: Error }) => {
  if (
    checkIfItsAViteStaleChunkLazyLoadingError(error) &&
    !isStaleChunkReloadCooldownActive() &&
    storeStaleChunkReloadTimestamp()
  )
    reloadWindow();
};
