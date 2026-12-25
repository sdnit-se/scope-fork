import { type ComponentProps } from 'react';
import { loadDatePicker } from 'twenty-ui/components/input';

import { ComesAfter } from '@/ui/input/components/ComesAfter';
import { type DatePicker as Calendar } from '@/ui/input/components/internal/date/components/DatePicker';
import {
  DatePickerLoadingFallback,
  StyledClearPlace,
} from '@/ui/input/components/internal/date/components/DatePickerLoadingFallback';
import { soon } from '~/utils/soon';

const DatePicker = soon(
  async () => {
    const [it] = await Promise.all([
      import('@/ui/input/components/internal/date/components/DatePicker'),
      // It is asked for once more when it shows.
      loadDatePicker().catch(() => undefined),
    ]);

    return { default: it.DatePicker };
  },
  undefined,
  { isFirst: true },
);

/** The calendar under a box in which a day is typed. The box is there at once, and this when it has been loaded. */
export const CalendarBelow = (props: ComponentProps<typeof Calendar>) => (
  <ComesAfter
    meanwhile={
      <>
        <DatePickerLoadingFallback day={props.plainDateString} />
        <StyledClearPlace />
      </>
    }
  >
    <DatePicker {...props} />
  </ComesAfter>
);
