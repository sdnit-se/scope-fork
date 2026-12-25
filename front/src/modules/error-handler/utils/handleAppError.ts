import { checkIfItsAViteStaleChunkLazyLoadingError } from '@/error-handler/utils/checkIfItsAViteStaleChunkLazyLoadingError';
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
  // Without a line no file can be had, and the browser would put a page of its own in the place of this one.
  const isAnswered = await fetch('/build-version.txt', {
    cache: 'no-store',
  }).then(
    ({ ok }) => ok,
    () => false,
  );
  if (isAnswered && storeStaleChunkReloadTimestamp()) reloadWindow();
};
