import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { useNavigate } from 'react-router-dom';
import { scope } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { listHere, targetState, useTarget } from '@/lists/many/target';
import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { useBeside } from '~/areas/beside';

type Here = HeadlessCommandContextApi;

/** Opens a page of the area beside all that are picked, or `whole` beside all that the list shows. */
export const useBesideMany = (address: string, whole = false) => {
  const store = useStore();
  const targetOf = useTarget();
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();

  return (here: Here) => {
    const list = store.get(listHere);
    store.set(
      targetState,
      whole && list
        ? {
            kind: list.kind.name,
            where: list.where,
            trashed: list.trashed,
            count: list.count,
            place: list.place,
          }
        : targetOf(here),
    );
    openRoutedPageInSidePanel({ path: address, resetNavigationStack: true });
  };
};

/** One person stands in the address, so that the page is the same when it is loaded again. */
export const useStop = () => {
  const one = useBeside('/audience/stop');
  const many = useBesideMany('/audience/stop');

  return (here: Here) => (here.selectedRecords.length === 1 ? one : many)(here);
};

/** Makes another list with the same people, or that follows the same view, and opens it. */
export const useCopy = () => {
  const navigate = useNavigate();

  return async ({ selectedRecords: [{ id: from }] }: Here) => {
    const { rows } = await scope.find('list', {
      fields: ['name', 'description', 'view'],
      where: { field: 'id', is: from },
    });
    const { description, view } = rows[0];
    const name = rows[0].name ?? '';
    const list = crypto.randomUUID();
    await scope.call([
      {
        do: 'change',
        with: {
          changes: [
            {
              kind: 'list',
              id: list,
              make: true,
              set: {
                name: t`Copy of ${name}`,
                description,
                view: view?.id ?? null,
              },
            },
          ],
        },
      },
      ...(view ? [] : [{ do: 'list.add', with: { list, from } }]),
    ]);
    navigate(
      getAppPath(AppPath.RecordShowPage, {
        objectNameSingular: 'list',
        objectRecordId: list,
      }),
    );
  };
};
