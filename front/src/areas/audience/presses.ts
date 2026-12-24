import { useStore } from 'jotai';
import { useNavigate } from 'react-router-dom';
import { scope } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { listHere, targetState, useTarget } from '@/lists/many/target';
import { useOpenRoutedPageInSidePanel } from '@/side-panel/routing/hooks/useOpenRoutedPageInSidePanel';
import { word } from '~/areas/word';

type Here = HeadlessCommandContextApi;

/** Opens a page of the area beside the record that is picked or open. */
export const useBeside = (address: string, title: string) => {
  const { openRoutedPageInSidePanel } = useOpenRoutedPageInSidePanel();

  return ({ selectedRecords }: Here) =>
    openRoutedPageInSidePanel({
      path: `${address}/${selectedRecords[0].id}`,
      pageTitle: word(title),
      resetNavigationStack: true,
    });
};

/** Opens one beside all that are picked, or `whole` beside all that the list shows. */
export const useBesideMany = (
  address: string,
  title: string,
  whole = false,
) => {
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
    openRoutedPageInSidePanel({
      path: address,
      pageTitle: word(title),
      resetNavigationStack: true,
    });
  };
};

/** Makes another list with the same people, or that follows the same view, and opens it. */
export const useCopy = () => {
  const navigate = useNavigate();

  return async ({ selectedRecords: [{ id: from }] }: Here) => {
    const { rows } = await scope.find('list', {
      fields: ['name', 'description', 'view'],
      where: { field: 'id', is: from },
    });
    const { name, description, view } = rows[0];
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
                name: word('Copy of {name}').replace('{name}', name ?? ''),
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
