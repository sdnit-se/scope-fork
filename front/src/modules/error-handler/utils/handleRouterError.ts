import { convertUnknownToError } from '@/error-handler/utils/convertUnknownToError';
import { handleAppError } from '@/error-handler/utils/handleAppError';

export const handleRouterError = (error: unknown) =>
  void handleAppError({ error: convertUnknownToError(error) });
