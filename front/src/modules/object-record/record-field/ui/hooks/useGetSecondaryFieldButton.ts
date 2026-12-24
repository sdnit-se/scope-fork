import { t } from '@lingui/core/macro';
import {
  IconArrowUpRight,
  type IconComponent,
  IconCopy,
  IconMail,
} from 'twenty-ui/icon';

import { led, useCopy, wayOf } from '@/records/Contacts';
import { useFieldHere } from '@/records/useFieldHere';
import { allIn, lookOf } from '@/records/values';
import { useWriteTo } from '~/areas/mail/useWriteTo';
import { openUrlInNewTab } from '~/utils/openUrlInNewTab';

type SecondaryFieldButton = {
  onClick: () => void;
  Icon: IconComponent;
  ariaLabel: string;
};

/** What a click on an address, a number or a link does not do: copy it, or go there where a click copies. */
export const useGetSecondaryFieldButton = (): SecondaryFieldButton[] => {
  const { field, row } = useFieldHere();
  const copy = useCopy();
  const writeTo = useWriteTo();
  const way = field && wayOf(field);
  const [main] = field ? allIn(field, row) : [];
  if (field === undefined || way === undefined || main === undefined) return [];

  if (!lookOf(field).copies) {
    return [
      {
        onClick: () => copy(way, main),
        Icon: IconCopy,
        ariaLabel: t`Copy`,
      },
    ];
  }

  return [
    way === 'mail'
      ? {
          onClick: () => void writeTo(main),
          Icon: IconMail,
          ariaLabel: t`Open in app`,
        }
      : {
          onClick: () => openUrlInNewTab(led(way, main).href),
          Icon: IconArrowUpRight,
          ariaLabel: t`Open link`,
        },
  ];
};
