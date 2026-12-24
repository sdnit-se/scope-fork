import { useLingui } from '@lingui/react/macro';
import { atom, useStore } from 'jotai';
import { useToast } from 'twenty-ui/components/feedback';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { kindOf, kindsState } from '@/records/kinds';
import { exported, type Shown } from '~/areas/sheets/exported';
import { word } from '~/areas/word';

/** What the list on the screen shows. Whoever shows a list keeps it here, so that the reader can take the same home as a file. */
export const listOnScreenState = atom<Shown | undefined>(undefined);

/** Gives the reader what is on the screen as a file: the ticked rows, or the whole list, or the record that is open with all its fields. */
export const useExport = () => {
  const { t } = useLingui();
  const store = useStore();
  const { enqueueToast } = useToast();

  return async ({
    objectMetadataItem,
    selectedRecords,
  }: HeadlessCommandContextApi) => {
    const kind = kindOf(
      store.get(kindsState),
      objectMetadataItem?.nameSingular,
    );
    if (!kind) return;
    const list = store.get(listOnScreenState);
    const isList = list?.kind === kind.name;
    const ids = selectedRecords.map(({ id }) => id);
    const count = await exported(
      {
        kind: kind.name,
        fields: isList
          ? list.fields
          : kind.fields.filter(
              ({ name, common }) => !common || name === 'made_at',
            ),
        ask:
          ids.length > 0
            ? {
                ...(isList && list.ask),
                where: { field: 'id', is: ids },
              }
            : isList
              ? list.ask
              : {},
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
