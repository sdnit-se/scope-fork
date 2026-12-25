import { useLingui } from '@lingui/react/macro';
import { useStore } from 'jotai';
import { useToast } from 'twenty-ui/components/feedback';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { useListPressed, useTarget } from '@/lists/many/target';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { useNumbers } from '@/records/useNumbers';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { exported } from '~/areas/sheets/exported';
import { word } from '~/areas/word';

/** Gives the reader what is on the screen as a file: the ticked rows, or the whole list, or the record that is open with all its fields. */
export const useExport = () => {
  const { t } = useLingui();
  const store = useStore();
  const { enqueueToast } = useToast();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const listOf = useListPressed();
  const targetOf = useTarget();
  const { marks } = useNumbers();

  return async (pressed: HeadlessCommandContextApi) => {
    const { kind: name, ids, where, trashed } = targetOf(pressed);
    const kind = kindOf(store.get(kindsState), name);
    if (!kind) return;
    const list = listOf(pressed);
    const isWhole = ids?.length === 0;
    const count = await exported(
      {
        kind: name,
        fields: list
          ? list.columns.flatMap(({ field }) => fieldOf(kind, field) ?? [])
          : kind.fields.filter(
              ({ name, common }) => !common || name === 'made_at',
            ),
        ask: {
          where: isWhole ? list?.where : where,
          trashed: isWhole ? list?.trashed : trashed,
          order: list?.order,
        },
      },
      { word, amount: t`Amount`, currency: t`Currency`, radix: marks.radix },
    );
    if (pressed.contextStoreInstanceId === MAIN_CONTEXT_STORE_INSTANCE_ID)
      closeSidePanelMenu();
    if (count === 0)
      enqueueToast({
        status: 'info',
        children: t`There is nothing to export.`,
      });
  };
};
