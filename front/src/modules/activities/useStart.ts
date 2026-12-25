import { useAtomValue } from 'jotai';
import { type Id } from 'scope';
import { v4 } from 'uuid';

import { kindOf, kindsState } from '@/records/kinds';
import { keepTyped } from '@/records/keepTyped';
import { oncePressed } from '@/records/oncePressed';
import { useMake } from '@/records/useMake';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';

/** Whether one may write a note or a task about records of a kind. That adds something to them, so one has to be able to change them. */
export const useMayWrite = (item: 'note' | 'task', about: string) => {
  const kinds = useAtomValue(kindsState);
  const may = (kind: string, what: string) =>
    kindOf(kinds, kind)?.may.includes(what) ?? false;

  return may(item, 'make') && may('about', 'make') && may(about, 'change');
};

/** Begins a note or a task about a record, and opens it beside that. */
export const useStart = () => {
  const make = useMake();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();

  return (item: 'note' | 'task', about: Id) =>
    oncePressed(async () => {
      const id = v4();
      const endTyped = keepTyped();
      const isMade = await make(
        { kind: item, id },
        { kind: 'about', id: v4(), values: { item: id, target: about } },
      );
      if (isMade) {
        openRecordInSidePanel({
          recordId: id,
          objectNameSingular: item,
          isNewRecord: true,
        });
      } else endTyped();
    });
};
