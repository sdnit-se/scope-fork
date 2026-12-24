import { useLingui } from '@lingui/react/macro';
import { useStore } from 'jotai';
import { useToast } from 'twenty-ui/components/feedback';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { listHere, useTarget } from '@/lists/many/target';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { exported } from '~/areas/sheets/exported';
import { word } from '~/areas/word';

/** Gives the reader what is on the screen as a file: the ticked rows, or the whole list, or the record that is open with all its fields. */
export const useExport = () => {
  const { t } = useLingui();
  const store = useStore();
  const { enqueueToast } = useToast();
  const targetOf = useTarget();

  return async (pressed: HeadlessCommandContextApi) => {
    const { kind: name, ids, where, trashed } = targetOf(pressed);
    const kind = kindOf(store.get(kindsState), name);
    if (!kind) return;
    const here = store.get(listHere);
    const list =
      here?.kind.name === name && !pressed.isInSidePanel ? here : undefined;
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
      { word, amount: t`Amount`, currency: t`Currency` },
    );
    if (count === 0)
      enqueueToast({
        status: 'info',
        children: t`There is nothing to export.`,
      });
  };
};
