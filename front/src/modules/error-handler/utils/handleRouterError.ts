import { convertUnknownToError } from '@/error-handler/utils/convertUnknownToError';
import { handleAppError } from '@/error-handler/utils/handleAppError';

export const handleRouterError = (error: unknown) =>
  handleAppError({ error: convertUnknownToError(error) });
