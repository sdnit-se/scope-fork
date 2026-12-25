import { atom, useAtom, useAtomValue, useSetAtom } from 'jotai';
import { createContext, useContext, useMemo } from 'react';
import { type Kind, type Where } from 'scope';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { kindOf, kindsState } from '@/records/kinds';
import { useRows } from '@/records/seen';
import { useSave } from '@/records/useSave';
import { type Row } from '@/records/values';
import { testsIn } from '@/lists/tests';
import { both, groupsNow, isKept, orderOf, type View, viewOf, wholeKind, withinShown } from '@/lists/view';
import { isAnswered } from '@/start/arrangement';
import { VIEWS } from '@/start/questions';

/** What somebody has made of a list for themselves. It stays as they left it in this browser, and nobody else sees it. */
export type Tried = Partial<Pick<View, 'columns' | 'groups' | 'looks'>> & {
  where?: Where | null;
  order?: string[];
  words?: string;
  trashed?: boolean;
  /**
   * What they had asked before a link brought them here, and how it was grouped. While what the link asks is shown, these are for that once, and
   * the ones from before come back after it and stay for the next time.
   */
  before?: Pick<Tried, 'where' | 'order' | 'groups' | 'looks'>;
  /** Whether they look among all, without the tests that the view has of its own, for as long as they look for something. */
  wide?: boolean;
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

const family = <A,>(make: (name: string) => A) => {
  const known = new Map<string, A>();
  return (name: string) => {
    const one = known.get(name) ?? make(name);
    known.set(name, one);
    return one;
  };
};

const keyOf = (name: string) => `list:${jotaiStore.get(currentWorkspaceMemberState.atom)?.id ?? ''}:${name}`;
const left = (name: string): Tried => {
  try {
    return JSON.parse(localStorage.getItem(keyOf(name)) ?? '{}');
  } catch {
    return {};
  }
};
/** What stands for the next time: how somebody has arranged the list, and what they asked themselves. */
const lasting = ({ words: _, trashed: __, wide: ___, before, ...rest }: Tried): Tried => ({ ...rest, ...before });
/** The same without what they asked, or with what they asked before a link brought them here. */
const unasked = ({ where: _, order: __, ...rest }: Tried) => lasting(rest);
const leave = (name: string, now: Tried) => {
  // A block on a page has no buttons that would tell of it.
  if (name.startsWith('block-')) return;
  const tried = lasting(now);
  try {
    if (Object.values(tried).every((one) => one === undefined)) localStorage.removeItem(keyOf(name));
    else localStorage.setItem(keyOf(name), JSON.stringify(tried));
  } catch {
    // A browser that lets nobody keep anything has it until the page closes.
  }
};
/**
 * What a link asks, over what somebody has made of a view with these groups. It leads to all that was counted where it stands, so what they look
 * for in the list, the trash and the columns that the view hides have no part in it.
 */
export const led = (was: Tried, link: Tried, kept: View['groups']): Tried => {
  const { where, order, groups, looks, before = { where, order, groups, looks } } = was;
  const now = groups === undefined ? kept : groups;
  return { ...was, words: undefined, trashed: undefined, wide: undefined, groups: now?.shown ? { ...now, shown: undefined } : groups, ...link, before };
};
/** Two tabs go each their own way, and the one that was changed last is what the next one begins with. */
export const triedIn = family((name) => {
  const now = atom(left(name));
  return atom(
    (get) => get(now),
    (get, set, change: Tried | ((was: Tried) => Tried)) => {
      const next = typeof change === 'function' ? change(get(now)) : change;
      set(now, next);
      leave(name, next);
    },
  );
});
export const picksIn = family(() => atom<Picks>({ all: false, ids: [] }));
export const cameFrom = family(() => atom<Came | null>(null));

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

/**
 * The views of a kind that somebody may see: everybody's, then their own. One that asks about a field that they do not see is refused by the
 * server. It is there all the same when it is their own, and for whoever arranges the fields and so sees all that there are: that field is gone,
 * and nobody else could take the test away, or the view.
 */
export const useViews = (kind: Kind | undefined) => {
  // The question that a page begins with, so its answer is there already.
  const all = useRows('view', kind && VIEWS).rows;
  const mayMend = kindOf(useAtomValue(kindsState), 'field')?.may.includes('change');
  const rows = useMemo(
    () => all?.filter(({ ask, owner }) => (ask as View['ask']).kind === kind?.name && (owner || mayMend || isAnswered(kind, (ask as View['ask']).where))),
    [all, kind, mayMend],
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
  /** The whole question, with the words that somebody looks for, of the columns that show. */
  where?: Where;
  /** The same without the tests that the view has of its own, when somebody looks for something and it has any. */
  wider?: Where;
  order: string[];
  /** So many rows and no more, for a list that is a block on a page. */
  limit?: number;
  /** What a view would ask for to show exactly this. */
  asked: View['ask'];
  /** Whether the tests, the words or the order are others than the view has, or a link brought them here and nothing of it is kept yet. */
  isTried: boolean;
  /** Whether anything at all is, such as the columns or the groups. */
  isOther: boolean;
  mayKeep: boolean;
  tryOut: (tried: Tried) => void;
  /** Changes a view that is somebody's own, and one that is everybody's only for whoever does it. */
  set: (change: Partial<View>) => void;
  /** Makes the view as it is on the screen now, for all who see it. */
  keep: () => Promise<void>;
  /** Shows the view as it is kept. */
  reset: () => void;
  /** Asks what the view asks, or what they had asked before a link, and leaves how they have arranged it. */
  unask: () => void;
};

export const ListContext = createContext<List | null>(null);
export const useList = () => {
  const list = useContext(ListContext);
  if (!list) throw new Error('This belongs in a list');
  return list;
};

export const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Everything that a list on the screen is, from the view it shows and what somebody has tried since. */
export const useListOf = (place: string, kind: Kind, views: View[], saved: View, base?: Where): List => {
  const save = useSave();
  const [tried, setTried] = useAtom(triedIn(`${place}:${saved.id}`));
  const kinds = useAtomValue(kindsState);
  const may = kindOf(kinds, 'view')?.may ?? [];

  return useMemo(() => {
    const kept = { ...saved, groups: groupsNow(kind, saved.groups) };
    const { where: all = kept.ask.where, order = kept.ask.order, words = '', trashed = false, wide, before, columns = kept.columns, groups = kept.groups, looks = kept.looks } = tried;
    const [tests, usual] = [testsIn(all ?? undefined), testsIn(kept.ask.where)];
    const more = tests.filter((one) => !usual.some((other) => same(one, other)));
    const isNarrow = more.length < tests.length && (more.length > 0 || words.trim() !== '');
    const isWide = wide && isNarrow;
    const where = isWide ? both(...more) : all;
    const said = words.trim() !== '' && { words: words.trim() };
    const view: View = { ...kept, columns, looks, groups: groupsNow(kind, groups), ask: { kind: kind.name, where: where ?? undefined, order } };
    const mayKeep = isKept(kept) && may.includes('change') && (kept.owner !== null || may.includes('do'));
    const tryOut = (next: Tried) =>
      setTried((was) => ({ ...was, ...next, ...(next.words?.trim() === '' && { wide: undefined }), ...(isWide && next.where !== undefined && { where: both(...usual, next.where) ?? null }) }));
    const asked = { ...view.ask, where: both(view.ask.where, said) };
    const isOwn = kept.owner !== null;
    const isLed = before !== undefined;
    const within = withinShown(kind, view);
    const isTried = isLed || !same(asked.where, kept.ask.where) || !same(orderOf(kind, order), orderOf(kind, kept.ask.order));

    return {
      place,
      kind,
      views,
      view,
      kept,
      words,
      trashed,
      where: both(base, asked.where, within),
      wider: isNarrow && !isWide ? both(base, ...more, said, within) : undefined,
      asked,
      order: orderOf(kind, order),
      isTried,
      isOther: isTried || (['columns', 'groups', 'looks'] as const).some((one) => !same(view[one], kept[one])),
      mayKeep,
      tryOut,
      set: ({ columns, groups, looks, ...rest }) => {
        const change = { ...rest, ...(columns && { columns }), ...(groups !== undefined && { groups }), ...(looks && { looks }) };
        const isForOnce = isLed && (groups !== undefined || looks !== undefined);
        if (mayKeep && isOwn && !isForOnce) void save('view', kept.id, change);
        else tryOut(change as Tried);
      },
      keep: async () => {
        // What somebody happens to look for is not what everybody wants to see.
        const { columns, groups, looks } = view;
        const isDone = await save('view', kept.id, { ask: isOwn ? asked : view.ask, columns, groups, looks });
        if (isDone) setTried(({ words, trashed }) => ({ trashed, ...(!isOwn && { words }) }));
      },
      reset: () => setTried(({ before }) => ({ where: before?.where, order: before?.order })),
      unask: () => setTried(unasked),
    };
    // `saved` is the same as long as nothing in it changes.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [place, kind, views, JSON.stringify(saved), tried, may.join(), JSON.stringify(base)]);
};

/** What leads from a record to the one beside it. One whose column is hidden has others in that column all the same. */
export const cameOf = ({ kind, view, kept, asked, order }: List): Came => ({
  kind: kind.name,
  where: asked.where,
  order,
  name: kept.name,
  by: view.looks === 'calendar' ? undefined : view.groups?.by,
});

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
