import { plural, t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { SidePanelPages } from 'twenty-shared/types';
import {
  IconArrowMerge,
  IconBoxMultiple,
  type IconComponent,
} from 'twenty-ui/icon';
import { v4 } from 'uuid';

import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { listHere, targetState, useTarget } from '@/lists/many/target';
import { useMany } from '@/lists/many/useMany';
import { type Tried, triedIn } from '@/lists/useList';
import { useNew } from '@/lists/useNew';
import { useNavigateSidePanel } from '@/side-panel/hooks/useNavigateSidePanel';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { sidePanelNavigationStackState } from '@/side-panel/states/sidePanelNavigationStackState';

type Here = HeadlessCommandContextApi;
type Does = (target: ReturnType<ReturnType<typeof useTarget>>) => unknown;

export const useMake = () => {
  const store = useStore();
  const makeNew = useNew();
  return () => {
    const here = store.get(listHere);
    // What somebody looks for by words says nothing of what a new one should be.
    const { words: _, ...where } = here?.where ?? {};
    return here && makeNew(here.kind, where);
  };
};

const useOpen = (
  page:
    | SidePanelPages.UpdateRecords
    | SidePanelPages.MergeRecords
    | SidePanelPages.MergeWithRecord,
  title: () => string,
  pageIcon: IconComponent,
) => {
  const store = useStore();
  const targetOf = useTarget();
  const { navigateSidePanel } = useNavigateSidePanel();
  return (here: Here) => {
    store.set(targetState, targetOf(here));
    navigateSidePanel({ page, pageTitle: title(), pageIcon, pageId: v4() });
  };
};
export const useUpdate = () =>
  useOpen(
    SidePanelPages.UpdateRecords,
    () => t`Update records`,
    IconBoxMultiple,
  );
export const useMergeHere = () =>
  useOpen(SidePanelPages.MergeRecords, () => t`Merge records`, IconArrowMerge);
export const useMergeWith = () =>
  useOpen(
    SidePanelPages.MergeWithRecord,
    () => t`Merge with another`,
    IconArrowMerge,
  );

/** Does something to what is picked, and leaves the list of all that can be done if it was pressed there. */
const useDone = (does: (many: ReturnType<typeof useMany>) => Does) => {
  const store = useStore();
  const targetOf = useTarget();
  const act = does(useMany());
  const { closeSidePanelMenu } = useSidePanelMenu();
  return (here: Here) => {
    const target = targetOf(here);
    const beside = store.get(sidePanelNavigationStackState.atom).at(-1);
    if (beside?.page === SidePanelPages.CommandMenuDisplay) {
      void closeSidePanelMenu();
    }
    return act(target);
  };
};
export const useTrash = () => useDone(({ trash }) => trash);
export const useRestore = () => useDone(({ restore }) => restore);
const usePressErase = () => useDone(({ erase }) => erase);
/** What is kept about people beside their own records, such as letters and forms, is read before it goes. */
const forPeople = ({ kind }: Here) =>
  kind?.name === 'person'
    ? ` ${t`Letters, forms and notes about them stay. To erase those too, open the person and choose Everything about this person.`}`
    : '';
const erasedWords = (count: number) =>
  plural(count, {
    one: 'This record and its history will be gone for good. Nobody can bring it back.',
    other:
      'These # records and their history will be gone for good. Nobody can bring them back.',
  });

/** The only thing here that nobody can take back, so it is asked first. */
export const useErase = {
  usePress: usePressErase,
  asks: (here: Here) => ({
    title: t`Permanently delete`,
    text:
      (here.targetedRecordsRule.mode === 'selection'
        ? erasedWords(here.targetedRecordsRule.selectedRecordIds.length)
        : t`All the records that are picked, and their history, will be gone for good. Nobody can bring them back.`) +
      forPeople(here),
    does: t`Permanently delete`,
  }),
};

const useTry = (tried: Tried) => {
  const store = useStore();
  return () => {
    const here = store.get(listHere);
    if (here) store.set(triedIn(here.view), (was) => ({ ...was, ...tried }));
  };
};
export const useSee = () => useTry({ trashed: true });
export const useHide = () => useTry({ trashed: false });
