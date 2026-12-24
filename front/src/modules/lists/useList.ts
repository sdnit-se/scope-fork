import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { createContext, useContext, useMemo } from 'react';
import { type Kind, type Where } from 'scope';

import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { kindOf, kindsState } from '@/records/kinds';
import { useRows } from '@/records/seen';
import { useSave } from '@/records/useSave';
import { type Row } from '@/records/values';
import { both, isKept, orderOf, type View, VIEW_FIELDS, viewOf, wholeKind } from '@/lists/view';

/** What somebody has tried in a list without keeping it for the next time. Nobody else sees it. */
export type Tried = Partial<Pick<View, 'columns' | 'groups' | 'looks'>> & {
  where?: Where | null;
  order?: string[];
  words?: string;
  trashed?: boolean;
};

/** The records that somebody has picked: these, or all that fit but these. */
export type Picks = { all: boolean; ids: string[]; open?: boolean };

/** The list somebody came from, so that its records can be gone through one by one. */
export type Came = {
  kind: string;
  where?: Where;
  order: string[];
  /** What the view is called, and the field that it is grouped by. */
  name?: string | null;
  by?: string;
};

const family = <T,>(first: T) => {
  const known = new Map<string, ReturnType<typeof atom<T>>>();
  return (name: string) => {
    const one = known.get(name) ?? atom(first);
    known.set(name, one);
    return one;
  };
};
export const triedIn = family<Tried>({});
export const picksIn = family<Picks>({ all: false, ids: [] });
export const cameFrom = family<Came | null>(null);

/** Records as they are now on the screen, with what somebody has just typed. */
export const useNow = (ids: string[]) => {
  const key = ids.join();
  return useAtomValue(
    useMemo(
      () => atom((get) => ids.map((id) => get(recordStoreFamilyState.atomFamily(id)) as Row | null)),
      // The ids are all it rests on.
      // oxlint-disable-next-line react-hooks/exhaustive-deps
      [key],
    ),
  ).filter((row): row is Row => row !== null && row !== undefined);
};

/** The views of a kind that somebody may see: everybody's, then their own. */
export const useViews = (kind: Kind | undefined) => {
  const { rows } = useRows(
    'view',
    kind && { fields: VIEW_FIELDS, where: { field: 'kind', is: kind.name }, order: ['place', 'name'], limit: 2000 },
  );
  const now = useNow(rows?.map(({ id }) => id) ?? []);
  return useMemo(() => {
    if (!kind || rows === undefined) return undefined;
    // Those that nothing on the page has shown before stand in the store only after this.
    const views = (now.length === rows.length ? now : rows).map(viewOf);
    const [shared, own] = [views.filter(({ owner }) => !owner), views.filter(({ owner }) => owner)];
    return [...(shared.length ? shared : [wholeKind(kind)]), ...own];
  }, [kind, rows, now]);
};

export type List = {
  /** What its choices are remembered under, such as the page or a block on it. */
  place: string;
  kind: Kind;
  views: View[];
  /** The view as it is shown now, and as it is kept. */
  view: View;
  kept: View;
  words: string;
  trashed: boolean;
  /** The whole question, with the words that somebody looks for. */
  where?: Where;
  order: string[];
  /** So many rows and no more, for a list that is a block on a page. */
  limit?: number;
  /** What a view would ask for to show exactly this. */
  asked: View['ask'];
  /** Whether the tests, the words or the order are others than the view has. */
  isTried: boolean;
  /** Whether what is changed here is changed in the view. */
  mayKeep: boolean;
  tryOut: (tried: Tried) => void;
  /** Changes the view for whoever sees it, or only here for one who may not. */
  set: (change: Partial<View>) => void;
  keep: () => Promise<boolean>;
};

export const ListContext = createContext<List | null>(null);
export const useList = () => {
  const list = useContext(ListContext);
  if (!list) throw new Error('This belongs in a list');
  return list;
};

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Everything that a list on the screen is, from the view it shows and what somebody has tried since. */
export const useListOf = (place: string, kind: Kind, views: View[], kept: View, base?: Where): List => {
  const save = useSave();
  const [tried, setTried] = useAtom(triedIn(`${place}:${kept.id}`));
  const kinds = useAtomValue(kindsState);
  const may = kindOf(kinds, 'view')?.may ?? [];

  return useMemo(() => {
    const { where = kept.ask.where, order = kept.ask.order, words = '', trashed = false, ...shown } = tried;
    const view: View = { ...kept, ...shown, ask: { kind: kind.name, where: where ?? undefined, order } };
    const mayKeep = isKept(kept) && may.includes('change') && (kept.owner !== null || may.includes('do'));
    const tryOut = (more: Tried) => setTried((was) => ({ ...was, ...more }));
    const asked = { ...view.ask, where: both(view.ask.where, words.trim() !== '' && { words: words.trim() }) };
    const isTried = !same(asked.where, kept.ask.where) || !same(orderOf(kind, order), orderOf(kind, kept.ask.order));

    return {
      place,
      kind,
      views,
      view,
      kept,
      words,
      trashed,
      where: both(base, asked.where),
      asked,
      order: orderOf(kind, order),
      isTried,
      mayKeep,
      tryOut,
      set: ({ columns, groups, looks, ...rest }) => {
        const change = { ...rest, ...(columns && { columns }), ...(groups !== undefined && { groups }), ...(looks && { looks }) };
        if (mayKeep) void save('view', kept.id, change);
        else tryOut(change as Tried);
      },
      keep: async () => {
        const isDone = await save('view', kept.id, { ask: asked });
        if (isDone) setTried(({ where: _, order: __, words: ___, ...was }) => was);
        return isDone;
      },
    };
    // `kept` is the same as long as nothing in it changes.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [place, kind, views, JSON.stringify(kept), tried, may.join(), JSON.stringify(base)]);
};

/** Which records are picked, and picking them. */
export const usePicks = (place: string) => {
  const [picks, set] = useAtom(picksIn(place));
  return useMemo(
    () => ({
      ...picks,
      isOpen: picks.open || picks.all || picks.ids.length > 0,
      has: (id: string) => picks.ids.includes(id) !== picks.all,
      set,
      toggle: (ids: string[], on: boolean) =>
        set((was) => ({
          ...was,
          ids: on === was.all ? was.ids.filter((id) => !ids.includes(id)) : [...new Set([...was.ids, ...ids])],
        })),
      none: () => set({ all: false, ids: [] }),
    }),
    [picks, set],
  );
};

export const useTryOutIn = (place: string) => useSetAtom(triedIn(place));

/** The question for the records that are picked in a list. */
export const pickedOnly = (picks: Picks, where?: Where): Where | undefined =>
  picks.all ? both(where, picks.ids.length > 0 && { field: 'id', not: picks.ids }) : { field: 'id', is: picks.ids };
