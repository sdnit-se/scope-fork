import { atom, useAtomValue, useStore } from 'jotai';
import { useMemo } from 'react';
import { type Where } from 'scope';

import { MAIN_CONTEXT_STORE_INSTANCE_ID } from '@/context-store/constants/MainContextStoreInstanceId';
import { type HeadlessCommandContextApi } from '@/command-menu-item/engine-command/types/HeadlessCommandContextApi';
import { kindOf, kindsState } from '@/records/kinds';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type List, picksIn, pickedOnly } from '@/lists/useList';
import { type Column } from '@/lists/view';

/** The list on the page, for the buttons above it. */
export const listHere = atom<(Pick<List, 'place' | 'kind' | 'where' | 'trashed' | 'order'> & {
  count: number;
  columns: Column[];
  /** The tests alone, for a new record. The words that somebody looks for and the columns that they have hidden say nothing of what it should be. */
  asks: Where | undefined;
  /** What the choices that somebody tries on this view are remembered under. */
  view: string;
}) | null>(null);
export const isTrashHere = () => jotaiStore.get(listHere)?.trashed ?? false;

/** What a button or a page beside the list is about: these records, or all that fit a test. */
export type Target = { kind: string; ids?: string[]; where?: Where; trashed: boolean; count: number; place?: string };

/** What was picked when a page beside the list was opened. It stays, whatever becomes of the list meanwhile. */
export const targetState = atom<Target | null>(null);

/** The list that a button was pressed over, also from the menu beside it. The page of a record that is open there has none. */
export const useListPressed = () => {
  const store = useStore();
  return ({ kind, contextStoreInstanceId }: HeadlessCommandContextApi) => {
    const here = store.get(listHere);
    return here?.kind.name === kind?.name && contextStoreInstanceId === MAIN_CONTEXT_STORE_INSTANCE_ID ? here : null;
  };
};

/** The records that a pressed button is about: those that are picked in the list, or the one that is open. */
export const useTarget = () => {
  const store = useStore();
  const listOf = useListPressed();
  return (pressed: HeadlessCommandContextApi): Target => {
    const { targetedRecordsRule, selectedRecords } = pressed;
    const here = listOf(pressed);
    const kind = pressed.kind?.name ?? '';
    const isAll = targetedRecordsRule.mode === 'exclusion';
    if (here && isAll) {
      const picks = store.get(picksIn(here.place));
      return { kind, where: pickedOnly(picks, here.where), trashed: here.trashed, count: here.count - picks.ids.length, place: here.place };
    }
    const ids = isAll ? [] : targetedRecordsRule.selectedRecordIds;
    return { kind, ids, where: { field: 'id', is: ids }, trashed: selectedRecords.some((one) => Boolean(one.trashed_at)), count: ids.length, place: here?.place };
  };
};

/** The kind and the records of the page beside the list. */
export const useTargetHere = () => {
  const target = useAtomValue(targetState);
  const kinds = useAtomValue(kindsState);
  return useMemo(() => ({ target, kind: kindOf(kinds, target?.kind) }), [target, kinds]);
};
