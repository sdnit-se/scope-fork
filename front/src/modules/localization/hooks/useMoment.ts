import { useDateTimeFormat } from '@/localization/hooks/useDateTimeFormat';
import { useDates } from '@/localization/hooks/useDates';
import { formatDateISOStringToDateTime } from '@/localization/utils/formatDateISOStringToDateTime';
import { beautifyPastDateRelativeToNow } from '~/utils/date-utils';

/** A moment as its reader has it: how long ago it was, and exactly when. */
export const useMoment = (at: string) => {
  const { dateFormat, timeFormat, timeZone } = useDateTimeFormat();
  const localeCatalog = useDates();

  return {
    ago: beautifyPastDateRelativeToNow(at, localeCatalog),
    exactly: formatDateISOStringToDateTime({
      date: at,
      timeZone,
      dateFormat,
      timeFormat,
      localeCatalog,
    }),
  };
};
