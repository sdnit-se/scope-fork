import { checkIfItsAViteStaleChunkLazyLoadingError } from '@/error-handler/utils/checkIfItsAViteStaleChunkLazyLoadingError';
import { isAnswered } from '@/error-handler/utils/isAnswered';
import { isStaleChunkReloadCooldownActive } from '@/error-handler/utils/isStaleChunkReloadCooldownActive';
import { storeStaleChunkReloadTimestamp } from '@/error-handler/utils/storeStaleChunkReloadTimestamp';
import { reloadWindow } from '~/utils/reloadWindow';

/** After a release the files of the one before are gone. A page that misses one is loaded again, but not over and over. */
export const handleAppError = async ({ error }: { error: Error }) => {
  if (
    !checkIfItsAViteStaleChunkLazyLoadingError(error) ||
    isStaleChunkReloadCooldownActive()
  )
    return;
  if ((await isAnswered()) && storeStaleChunkReloadTimestamp()) reloadWindow();
};
