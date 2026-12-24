import { atom, useAtom } from 'jotai';

/** What a timeline can be narrowed to: what was changed in the record itself, or what was linked to it, kind by kind. */
export const GROUPS = ['changes', 'note', 'task', 'message', 'file'] as const;
export type Group = (typeof GROUPS)[number];

const pickedState = atom<Record<string, Group[]>>({});

/** The groups that somebody has picked on the timeline of a record. Without any, all of them are there. */
export const usePicked = (
  record: string,
): [Group[], (picked: Group[]) => void] => {
  const [all, setAll] = useAtom(pickedState);

  return [
    all[record] ?? [],
    (picked) => setAll((before) => ({ ...before, [record]: picked })),
  ];
};
