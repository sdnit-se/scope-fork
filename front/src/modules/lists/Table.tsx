import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useStore } from 'jotai';
import { type MouseEvent, type SyntheticEvent, type UIEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router-dom';
import { hold, scope, type Where } from 'scope';
import { Key } from 'ts-key-enum';
import { IconChevronDown, IconChevronRight } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';

import { useOpenCommandMenuDropdownAtCursor } from '@/command-menu-item/hooks/useOpenCommandMenuDropdownAtCursor';
import { fieldOf } from '@/records/kinds';
import { letterOf } from '@/records/letterOf';
import { seen } from '@/records/seen';
import { useOpen } from '@/records/useOpen';
import { doneState, useSave, useSorry } from '@/records/useSave';
import { askedFor, emptied, isEmpty as hasNothing, mayEdit, type Row } from '@/records/values';
import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { PageFocusId } from '@/types/PageFocusId';
import { useWorkspaceSurface } from '@/ui/layout/hooks/useWorkspaceSurface';
import { usePushFocusItemToFocusStack } from '@/ui/utilities/focus/hooks/usePushFocusItemToFocusStack';
import { useRemoveFocusItemFromFocusStackById } from '@/ui/utilities/focus/hooks/useRemoveFocusItemFromFocusStackById';
import { currentFocusIdSelector } from '@/ui/utilities/focus/states/currentFocusIdSelector';
import { FocusComponentType } from '@/ui/utilities/focus/types/FocusComponentType';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';
import { useNumberFormat } from '@/localization/hooks/useNumberFormat';
import { useCells } from '@/lists/cells';
import { Edit, type Way } from '@/lists/Edit';
import { Empty } from '@/lists/Empty';
import { Foot } from '@/lists/Foot';
import { type Part, PartName, partsOf, withinGroup } from '@/lists/groups';
import { Head } from '@/lists/Head';
import { PAGE, usePages, type Wanted } from '@/lists/pages';
import { Line } from '@/lists/Line';
import { CHECK, GUTTER, ROW, TRAIL } from '@/lists/styles';
import { Tip } from '@/lists/Tip';
import { useTotals } from '@/lists/totals';
import { useSay } from '@/lists/useSay';
import { useStill } from '@/lists/useStill';
import { useTakeBack } from '@/lists/useTakeBack';
import { useCellText } from '@/lists/useCellText';
import { useList, usePicks } from '@/lists/useList';
import { both, columnsOf, type Shown } from '@/lists/view';
import { word } from '~/areas/word';
import { useCopyToClipboard } from '~/hooks/useCopyToClipboard';

/** So many rows the server gives at once. */
const MOST = 2000;

/** So far from its line a row is looked for that others have moved. */
const NEAR = 500;

/** Rows above and below the ones that show, so that a quick turn of the wheel finds something. */
const SPARE = 12;

const Scroller = styled.div`
  height: 100%;
  margin-left: ${GUTTER}px;
  overflow: auto;
`;

const Whole = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100%;
  min-width: 100%;
  position: relative;
`;

const GroupLine = styled.button`
  align-items: center;
  background: ${themeCssVariables.background.primary};
  border: none;
  border-bottom: 1px solid ${themeCssVariables.border.color.light};
  box-sizing: border-box;
  color: ${themeCssVariables.font.color.tertiary};
  cursor: pointer;
  display: flex;
  font: inherit;
  gap: ${themeCssVariables.spacing[2]};
  height: ${ROW}px;
  left: 0;
  padding: 0 ${themeCssVariables.spacing[2]};
  position: absolute;
  width: 100%;
`;

const Nothing = styled.div`
  flex: 1;
  left: 0;
  position: sticky;
`;

const Sorry = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  left: 0;
  padding: ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[5]};
  position: sticky;
`;

/** One group with the places of its lines, counted in rows from the top. */
type Placed = Part & { part: string; from: number; count: number; isOpen: boolean; foot: boolean };

/** Where the keyboard is: on a row, or on one of its cells, and whether it came there from a box, as it does down a column. */
type Spot = { id: string; n: number; column: string | null; isOn?: boolean };

/** Where somebody was in a list before they opened something in it. */
const left = new Map<string, number>();

/** What the words above the page of a record take along to its list: which one it is, counted from one, among those in the trash or the others. */
export type WayBack = { back: { kind: string; at?: number | null; trashed: boolean } };

/** The rows of a list, from the first at once to as many as there are, with groups when the view has some. */
export const Table = () => {
  const { i18n } = useLingui();
  const store = useStore();
  const list = useList();
  const { place, kind, view, where, order, trashed, words, limit = Infinity } = list;
  const picks = usePicks(place);
  const save = useSave();
  const say = useSay();
  const takeBack = useTakeBack(kind.name, `${place}:${view.id}`);
  const textOf = useCellText();
  const { copyToClipboard } = useCopyToClipboard();
  const sorryFor = useSorry();
  const { formatNumber } = useNumberFormat();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const openRecord = useOpen();
  const { draw, onMouseDown, onClick } = useCells();
  const { openCommandMenuDropdownAtCursor } = useOpenCommandMenuDropdownAtCursor();
  const surface = useWorkspaceSurface();
  const isBack = useNavigationType() === 'POP';
  const { state: way } = useLocation() as { state: WayBack | null };

  const [resized, setResized] = useState<{ field: string; width: number }>();
  const columns = useMemo(
    () => columnsOf(kind, view).map((column) => (resized?.field === column.field.name ? { ...column, width: resized.width } : column)),
    [kind, view, resized],
  );

  // ── What there is ──
  const by = view.groups ? fieldOf(kind, view.groups.by) : undefined;
  const groups = by ? view.groups : null;
  const counted = useTotals({ kind: kind.name, where, trashed, columns: view.columns, by: groups?.by, per: groups?.per ?? (by && ['date', 'time'].includes(by.type) ? 'day' : undefined) });
  const whole = useTotals(groups ? { kind: kind.name, where, trashed, columns: view.columns } : {});
  const total = groups ? whole?.[0] : counted?.[0];
  const isCounted = counted !== undefined;
  const [closed, setClosed] = useState<string[]>([]);

  const [first, setFirst] = useState(0);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(() => window.innerHeight);
  useLayoutEffect(() => {
    if (!scroller) return;
    const watch = new ResizeObserver(() => setHeight(scroller.clientHeight));
    watch.observe(scroller);
    return () => watch.disconnect();
  }, [scroller]);

  // The rows come before anybody has counted them, so the first hundred is on its way already.
  const guessed = useRef<Record<string, number>>({});
  const placed: Placed[] = useMemo(() => {
    if (!groups || !by) {
      const count = Math.min(limit, isCounted ? (total?.count ?? 0) : (guessed.current[''] ?? PAGE));
      return [{ key: null, group: total, part: '', from: 0, count, isOpen: true, foot: false }];
    }
    let from = 0;
    const hasFoot = view.columns.some((column) => column.total);
    return partsOf(groups, by, counted).map((one) => {
      const part = String(one.key);
      const isOpen = !closed.includes(part);
      const count = one.group?.count ?? 0;
      const it = { ...one, part, from, count, isOpen, foot: isOpen && hasFoot && count > 0 };
      from += 1 + (isOpen ? count : 0) + (it.foot ? 1 : 0);
      return it;
    });
  }, [groups, by, counted, isCounted, total, closed, view.columns, limit]);

  const last = placed.at(-1);
  const lines = last ? last.from + (groups ? 1 : 0) + (last.isOpen ? last.count : 0) + (last.foot ? 1 : 0) : 0;
  const top = groups ? 1 : 0;
  const start = Math.max(0, first - SPARE);
  const end = Math.min(lines, first + Math.ceil(height / ROW) + SPARE);

  /** What stands on a line: the head or the foot of a group, or one of its records. */
  const lineAt = useCallback(
    (line: number) => {
      const group = placed.findLast(({ from }) => from <= line);
      const n = group ? line - group.from - top : -1;
      return group && { group, n, is: n < 0 ? ('head' as const) : n < group.count ? ('row' as const) : ('foot' as const) };
    },
    [placed, top],
  );

  const whereIn = useCallback((key: Part['key']) => (groups && by ? both(where, withinGroup(groups, by, key)) : where), [groups, by, where]);
  const wanted = useMemo(() => {
    const all = new Map<string, Wanted>();
    // Whoever has begun to go down finds the next hundred there already.
    for (let line = start; line < (start > 0 ? Math.min(lines, end + PAGE) : end); line++) {
      const it = lineAt(line);
      if (it?.is !== 'row') continue;
      const page = Math.floor(it.n / PAGE);
      const { part, key } = it.group;
      all.set(`${part} ${page}`, { part, page, where: whereIn(key) });
    }
    return [...all.values()];
  }, [start, end, lines, lineAt, whereIn]);

  const fields = useMemo(() => {
    // Where somebody looks for words, each row says in which field they were found.
    const more = words ? kind.fields.filter(({ common, type }) => !common && !['secret', 'data', 'flag'].includes(type)).map(({ name }) => name) : [];
    return askedFor(kind, [...view.columns.map(({ field }) => field), ...more, 'trashed_at']);
  }, [kind, view.columns, words]);
  const { at, known, sorry } = usePages({ kind: kind.name, fields, order, trashed }, wanted);
  if (!isCounted) guessed.current[''] = known('') ?? PAGE;

  const rowAt = useCallback(
    (line: number): Row | undefined => {
      const it = lineAt(line);
      return it?.is === 'row' ? at(it.group.part, it.n) : undefined;
    },
    [at, lineAt],
  );

  // ── Staying where one is ──
  const anchor = useRef<{ id: string; line: number } | undefined>(undefined);
  useLayoutEffect(() => {
    // When rows have come or gone above, those that somebody is looking at stay under their eyes.
    const was = anchor.current;
    if (scroller && was && was.line > 0 && rowAt(was.line) && rowAt(was.line)?.id !== was.id) {
      for (let step = 1; step <= PAGE; step++) {
        const now = [was.line + step, was.line - step].find((line) => rowAt(line)?.id === was.id);
        if (now === undefined) continue;
        const to = scroller.scrollTop + (now - was.line) * ROW;
        scroller.scrollTop = to;
        // At the end of the list there is no room for it until somebody has counted them again.
        if (scroller.scrollTop < to - 1) return;
        break;
      }
    }
    // Where the browser is, is known from its last turn. Asking it would make it lay out all rows first.
    const row = rowAt(first);
    anchor.current = row && { id: row.id, line: first };
  });
  const name = `${place}:${view.id}`;
  const isPlaced = useRef(false);
  useLayoutEffect(() => {
    if (!scroller || !isCounted || isPlaced.current) return;
    isPlaced.current = true;
    const from = way?.back?.kind === kind.name ? way.back : undefined;
    let to = isBack || from ? (left.get(name) ?? 0) : 0;
    // Whoever has gone from one record to the next has the last one in the middle. Among groups its place says nothing of the line.
    if (from?.at && from.trashed === Boolean(trashed) && !isBack && !groups) to = Math.max(0, (from.at - 0.5) * ROW - scroller.clientHeight / 2);
    if (to > 0) scroller.scrollTop = to;
    // Whoever comes through the menu is at the top, and has not scrolled there.
    left.set(name, to);
  }, [scroller, isCounted, isBack, name, way, kind, groups, trashed]);
  const question = JSON.stringify([where, order, trashed]);
  const asked = useRef(question);
  useLayoutEffect(() => {
    if (asked.current === question) return;
    asked.current = question;
    if (scroller) scroller.scrollTop = 0;
  }, [question, scroller]);

  const handleScroll = ({ currentTarget }: UIEvent<HTMLDivElement>) => {
    left.set(name, currentTarget.scrollTop);
    const line = Math.floor(currentTarget.scrollTop / ROW);
    if (line !== first) flushSync(() => setFirst(line));
  };

  // ── The keyboard, and editing where it is ──
  const [spot, setSpot] = useState<Spot>();
  const [edited, setEdited] = useState<{ row: Row; column: Shown; element: HTMLElement; typed?: string }>();
  const lineOf = (id: string, near: number) => {
    if (rowAt(near)?.id === id) return near;
    for (let line = start; line < end; line++) if (rowAt(line)?.id === id) return line;
    return undefined;
  };
  const cellOf = (id: string, column: string) => {
    const line = scroller?.querySelector(`[data-row="${id}"]`);
    return line?.querySelector<HTMLElement>(`[data-cell="${column}"]`) ?? undefined;
  };

  // On a screen at 125 per cent the browser scrolls to whole points of that, which can be up to one more than it was told.
  const isInView = (line: number) => scroller !== null && line * ROW >= scroller.scrollTop - 1 && (line + 1) * ROW < scroller.scrollTop + scroller.clientHeight;
  const go = (line: number, column: string | null, isOn?: boolean) => {
    let to = line;
    const step = spot && line < spot.n ? -1 : 1;
    while (to >= 0 && to < lines && lineAt(to)?.is !== 'row') to += step;
    const row = rowAt(to);
    if (!row || !scroller) return;
    setSpot({ id: row.id, n: to, column, isOn: isOn ?? spot?.isOn });
    const under = scroller.querySelector<HTMLElement>('[data-foot]')?.offsetHeight ?? 0;
    const from = to * ROW;
    if (from < scroller.scrollTop) scroller.scrollTop = from;
    else if (from + 2 * ROW + under > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = from + 2 * ROW + under - scroller.clientHeight;
    const cell = column === null ? undefined : cellOf(row.id, column);
    if (cell && columns[0]?.field.name !== column) {
      const stuck = columns[0].width + (picks.isOpen ? CHECK : 0);
      if (cell.offsetLeft - stuck < scroller.scrollLeft) scroller.scrollLeft = cell.offsetLeft - stuck;
      else if (cell.offsetLeft + cell.offsetWidth > scroller.scrollLeft + scroller.clientWidth) scroller.scrollLeft = cell.offsetLeft + cell.offsetWidth - scroller.clientWidth;
    }
  };

  const open = useStill((id: string, column: Shown, typed?: string) => {
    const element = cellOf(id, column.field.name);
    const row = seen(store, id);
    if (!element || !row || !mayEdit(kind, column.field, row)) return;
    if (column.field.type !== 'flag') setEdited({ row, column, element, typed });
    // It is turned by a press, and no letter says which way.
    else if (typed === undefined) void save(kind.name, id, { [column.field.name]: row[column.field.name] !== true });
  });
  const empty = async (id: string, column: Shown) => {
    const { field } = column;
    const values = emptied(kind, field);
    // Without its name nobody knows what the row was, so another one is written there in place of none.
    if (field.name === kind.label || !values) return open(id, column, '');
    const fieldLabel = word(field.words);
    if (hasNothing(field, seen(store, id)) || !(await save(kind.name, id, values))) return;
    const calls = store.get(doneState).at(-1);
    say(t`${fieldLabel} was emptied`, () => takeBack(calls));
  };

  /**
   * The cell that somebody has just pressed while another one was open. That press closes the open one, and is meant for this one too, however
   * long they hold it and whatever key goes down meanwhile, as Ctrl does when they are about to paste. A click comes as soon as the button is up,
   * and without one the box has stayed open. Whoever presses `beside` the table has left it, with the box and with the keyboard.
   */
  const pressed = useRef<{ id: string; column: Shown } | 'beside' | undefined>(undefined);
  const hearPress = useStill((event: PointerEvent) => {
    const target = event.target as HTMLElement;
    const [id, name] = [target.closest<HTMLElement>('[data-row]')?.dataset.row, target.closest<HTMLElement>('[data-cell]')?.dataset.cell];
    const column = columns.find(({ field }) => field.name === name);
    const isMeant = id && column && scroller?.contains(target) && !target.closest('a, button') && event.pointerType !== 'touch' && event.button === 0;
    pressed.current = isMeant ? { id, column } : 'beside';
  });
  // The empty part below the rows is no part of the table. The bar that scrolls it is, and that is the scroller itself.
  const isBelow = (target: EventTarget) => (target as HTMLElement).parentElement === scroller;
  /** Hears a press in the box too, which stands elsewhere on the page, and before a list there keeps it to itself. */
  const hearOwn = ({ target }: SyntheticEvent) => {
    if (pressed.current === 'beside' && !isBelow(target)) pressed.current = undefined;
  };
  const hearUp = useStill(() => {
    const was = pressed.current;
    setTimeout(() => {
      if (pressed.current === was) pressed.current = undefined;
    });
  });
  const isEditing = edited !== undefined;
  // Between two boxes too, or whoever writes down a column that the list is sorted by would come to a row that they have written in already.
  const isGoingOn = spot?.isOn === true && spot.column !== null;
  useLayoutEffect(() => (isGoingOn ? hold() : undefined), [isGoingOn]);
  useLayoutEffect(() => {
    const n = spot && lineOf(spot.id, spot.n);
    if (n !== undefined && n !== spot?.n) setSpot((was) => was && { ...was, n });
  });
  // A row that was scrolled away and comes back is drawn anew, and the box stands over the new one.
  useLayoutEffect(() => {
    if (!edited || edited.element.isConnected) return;
    const element = cellOf(edited.row.id, edited.column.field.name);
    if (element) setEdited({ ...edited, element });
  });
  useEffect(() => {
    if (!isEditing) return;
    document.addEventListener('pointerdown', hearPress, true);
    document.addEventListener('pointerup', hearUp, true);
    return () => {
      document.removeEventListener('pointerdown', hearPress, true);
      document.removeEventListener('pointerup', hearUp, true);
    };
  }, [isEditing, hearPress, hearUp]);

  const handleDone = useStill((way?: Way) => {
    setEdited(undefined);
    const to = pressed.current;
    pressed.current = undefined;
    if (!way && to) {
      if (to === 'beside') return setSpot(undefined);
      setSpot({ id: to.id, n: lineOf(to.id, spot?.n ?? 0) ?? 0, column: to.column.field.name });
      // What is turned by a press asks for one of its own.
      if (to.column.field.type !== 'flag') open(to.id, to.column);
      return;
    }
    if (!way || !spot || spot.column === null) return;
    const at = columns.findIndex(({ field }) => field.name === spot.column);
    const next = way === 'left' ? columns[at - 1] : way === 'right' ? columns[at + 1] : columns[at];
    const here = lineOf(spot.id, spot.n);
    if (here !== undefined) go(here + (way === 'down' ? 1 : 0), next?.field.name ?? spot.column, true);
    // Where the row has gone, the one that stood below it stands now, and there is no cell beside this one.
    else if (way === 'down') go(spot.n, spot.column, true);
    else setSpot(undefined);
  });

  const pick = async (id: string, line: number, isRange: boolean) => {
    const last = pickedLast.current;
    pickedLast.current = { id, line };
    if (!isRange || last === undefined || (!picks.all && picks.ids.length === 0)) return picks.toggle([id], !picks.has(id));
    const from = lineOf(last.id, last.line) ?? (await findAgain(last));
    if (from === undefined) return picks.toggle([id], true);
    const ids: string[] = [];
    // Those that somebody has scrolled past are not all here any more, so the first and the last of them in each group are asked for.
    const others = new Map<Placed, [number, number]>();
    for (let n = Math.min(from, line); n <= Math.max(from, line); n++) {
      const it = lineAt(n);
      if (it?.is !== 'row') continue;
      const row = at(it.group.part, it.n);
      if (row) ids.push(row.id);
      else others.set(it.group, [others.get(it.group)?.[0] ?? it.n, it.n]);
    }
    picks.toggle(ids, true);
    others.forEach(([first, last], { key }) => void pickBetween(whereIn(key), first, last));
  };
  const pickedLast = useRef<{ id: string; line: number } | undefined>(undefined);
  /** On which line a row stands that somebody has scrolled past, since others may have made some above it. */
  const findAgain = async ({ id, line }: { id: string; line: number }) => {
    const it = lineAt(line);
    if (it?.is !== 'row') return undefined;
    const skip = Math.max(0, it.n - NEAR);
    try {
      const { answer } = await scope.act('find', { kind: kind.name, fields: [], where: whereIn(it.group.key), order, trashed, skip, limit: 2 * NEAR });
      const at = (answer.rows as Row[]).findIndex((row) => row.id === id);
      return at < 0 || asked.current !== question ? undefined : line - it.n + skip + at;
    } catch (error) {
      sorryFor(error, kind.name);
      return undefined;
    }
  };
  const pickBetween = async (where: Where | undefined, first: number, last: number) => {
    try {
      for (let skip = first; skip <= last; skip += MOST) {
        const { answer } = await scope.act('find', { kind: kind.name, fields: [], where, order, trashed, skip, limit: Math.min(MOST, last + 1 - skip) });
        // Another question is another list, in which nothing is picked yet.
        if (asked.current !== question) return;
        picks.toggle((answer.rows as Row[]).map(({ id }) => id), true);
      }
    } catch (error) {
      sorryFor(error, kind.name);
    }
  };

  const handleKey = (event: KeyboardEvent) => {
    const { key, shiftKey, altKey } = event;
    // With AltGr one writes such as @, though Windows calls it Ctrl and Alt.
    const isCommand = (event.ctrlKey || event.metaKey) && !event.getModifierState('AltGraph');
    const target = event.target as HTMLElement;
    if (edited || target.closest('input, textarea, [contenteditable], [role="menu"], [role="listbox"]')) return;
    if (event.repeat && !key.startsWith('Arrow')) return;
    const done = () => event.preventDefault();
    const here = spot && lineOf(spot.id, spot.n);
    const column = columns.findIndex(({ field }) => field.name === spot?.column);
    const letter = letterOf(event);
    // Whoever has scrolled away from the cell sees it again first, and not that something they cannot see has changed.
    const isOpening = letter !== undefined || (key === Key.Enter && !isCommand && !shiftKey);
    if (scroller && here !== undefined && spot?.column && !isInView(here) && (isOpening || key === Key.Backspace || key === Key.Delete)) {
      done();
      // The row is drawn at once, so that the box is there for the next letter, and before somebody presses another cell.
      flushSync(() => {
        go(here, spot.column);
        setFirst(Math.floor(scroller.scrollTop / ROW));
      });
      if (isOpening && columns[column]) open(spot.id, columns[column], letter === ' ' ? undefined : letter);
      return;
    }

    if (isCommand && key.toLowerCase() === 'a') {
      done();
      picks.set({ all: true, ids: [] });
    } else if (isCommand && key.toLowerCase() === 'z' && !shiftKey) {
      done();
      void takeBack();
    } else if (isCommand && key.toLowerCase() === 'c') {
      const field = columns[Math.max(column, 0)]?.field;
      const row = spot && seen(store, spot.id);
      // What somebody has marked with the mouse is what they mean.
      if (!row || !field || window.getSelection()?.toString()) return;
      done();
      void copyToClipboard(textOf(field, row));
    } else if (key === Key.Escape) {
      if (spot && spot.column !== null) setSpot({ ...spot, column: null });
      else {
        setSpot(undefined);
        picks.none();
      }
    } else if (key === Key.ArrowDown || key === Key.ArrowUp || (key === Key.Enter && shiftKey)) {
      done();
      if (here === undefined) go(first + top, null);
      else go(here + (key === Key.ArrowDown ? 1 : -1), spot?.column ?? null);
    } else if (here === undefined || !spot) {
      return;
    } else if (key === Key.ArrowLeft || key === Key.ArrowRight || key === Key.Tab) {
      if (spot.column === null) return;
      done();
      const to = columns[column + (key === Key.ArrowLeft || (key === Key.Tab && shiftKey) ? -1 : 1)];
      if (to) go(here, to.field.name);
    } else if (key === Key.Enter && isCommand) {
      done();
      openRecordInSidePanel({ recordId: spot.id, objectNameSingular: kind.name });
    } else if (key === Key.Enter) {
      done();
      if (spot.column === null) go(here, columns[0].field.name);
      else if (columns[column]) open(spot.id, columns[column]);
    } else if (spot.column === null) {
      if (key.toLowerCase() === 'x' && !isCommand && !altKey) void pick(spot.id, here, shiftKey);
    } else if ((key === Key.Backspace || key === Key.Delete) && columns[column] && mayEdit(kind, columns[column].field, seen(store, spot.id))) {
      done();
      void empty(spot.id, columns[column]);
    } else if (letter && columns[column]) {
      done();
      // A space opens the cell as Enter does, and does not take the place of what stands there.
      open(spot.id, columns[column], letter === ' ' ? undefined : letter);
    }
  };
  const isThere = spot !== undefined;
  const isOnCell = isThere && spot.column !== null;
  const isBeside = surface.type === 'side-panel';
  // Where nobody is in it yet, only the page of a list goes to its rows. Once somebody is, it has the keys itself, also on a dashboard.
  const own = `${place}-spot`;
  const listens = isThere ? own : isBeside ? SIDE_PANEL_FOCUS_ID : PageFocusId.RecordIndex;
  const { pushFocusItemToFocusStack } = usePushFocusItemToFocusStack();
  const { removeFocusItemFromFocusStackById } = useRemoveFocusItemFromFocusStackById();
  // On a cell a letter is a letter, and G and P after each other are no way to another page.
  useLayoutEffect(() => {
    if (!isThere) return;
    pushFocusItemToFocusStack({ focusId: own, component: { type: FocusComponentType.RECORD_TABLE_CELL, instanceId: own }, globalHotkeysConfig: { enableGlobalHotkeysConflictingWithKeyboard: !isOnCell && !isBeside } });
    return () => removeFocusItemFromFocusStackById({ focusId: own });
  }, [isThere, isOnCell, isBeside, spot?.id, spot?.column, own, pushFocusItemToFocusStack, removeFocusItemFromFocusStackById]);
  // Nobody goes on down a column once something else has the keyboard, such as the panel or a menu, and what they do there shows here at once.
  const focused = useAtomStateValue(currentFocusIdSelector);
  const isElsewhere = focused !== own && !focused?.startsWith('list-');
  useLayoutEffect(() => {
    if (isElsewhere && spot?.isOn) setSpot({ ...spot, isOn: false });
  }, [isElsewhere, spot]);
  const hearOutside = useStill((event: globalThis.MouseEvent | ClipboardEvent) => {
    const target = event.target as HTMLElement;
    if (!spot || edited || store.get(currentFocusIdSelector.atom) !== own) return;
    if (event.type === 'paste') {
      const text = (event as ClipboardEvent).clipboardData?.getData('text/plain').trim();
      const column = columns.find(({ field }) => field.name === spot.column);
      if (!text || !column || target.closest('input, textarea, [contenteditable]')) return;
      // The box that opens has the keyboard at once, and would be given it a second time.
      event.preventDefault();
      open(spot.id, column, text);
    } else if (!scroller?.contains(target) || isBelow(target)) setSpot(undefined);
  });
  useEffect(() => {
    document.addEventListener('mousedown', hearOutside);
    document.addEventListener('paste', hearOutside);
    return () => {
      document.removeEventListener('mousedown', hearOutside);
      document.removeEventListener('paste', hearOutside);
    };
  }, [hearOutside]);
  useHotkeysOnFocusedElement({
    keys: ['*'],
    callback: handleKey,
    focusId: listens,
    dependencies: [handleKey],
    options: { enableOnFormTags: false, enableOnContentEditable: false, preventDefault: false },
  });

  const handleClick = useStill((event: MouseEvent<HTMLElement>, id: string, line: number) => {
    const target = event.target as HTMLElement;
    const cell = target.closest<HTMLElement>('[data-cell]');
    if (target.closest('[data-check]')) return void pick(id, line, event.shiftKey);
    // A name, an address and a number are links of their own. Beside them a click edits.
    if (target.closest('a, button, [data-clickable]')) return;
    if (view.looks === 'list') return openRecord(kind.name, id);
    if (!cell?.dataset.cell) return;
    const name = cell.dataset.cell;
    setSpot({ id, n: line, column: name });
    const column = columns.find(({ field }) => field.name === name);
    if (column) open(id, column);
  });

  const handleMenu = (event: MouseEvent<HTMLElement>) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>('[data-row]')?.dataset.row;
    if (id && openCommandMenuDropdownAtCursor(event) && !picks.has(id)) picks.set({ all: false, ids: [id] });
  };

  const isPlain = view.looks === 'list';
  const width = isPlain ? '100%' : columns.reduce((sum, column) => sum + column.width, TRAIL + (picks.isOpen ? CHECK : 0));
  const shown = [];
  for (let line = start; line < end; line++) {
    const it = lineAt(line);
    if (!it) continue;
    const { group, n, is } = it;
    const down = (line + (isPlain ? 0 : 1)) * ROW;
    if (is === 'row') {
      const row = at(group.part, n);
      shown.push(
        <Line
          key={row?.id ?? `${group.part} ${n}`}
          kind={kind}
          row={row}
          line={line}
          down={down}
          columns={columns}
          draw={draw}
          isPicking={picks.isOpen}
          isPicked={row !== undefined && picks.has(row.id)}
          spot={row && spot?.id === row.id ? (spot.column ?? '') : undefined}
          words={words}
          isPlain={isPlain}
          onClick={handleClick}
        />,
      );
    } else if (is === 'head' && groups && by) {
      shown.push(
        <GroupLine key={`head ${group.part}`} type="button" aria-expanded={group.isOpen} style={{ top: down }} onClick={() => setClosed((was) => (group.isOpen ? [...was, group.part] : was.filter((one) => one !== group.part)))}>
          {group.isOpen ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
          <PartName field={by} groups={groups} part={group} locale={i18n.locale} />
          {formatNumber(group.count)}
        </GroupLine>,
      );
    } else if (is === 'foot') {
      shown.push(<Foot key={`foot ${group.part}`} columns={columns} group={group.group} isPicking={picks.isOpen} style={{ position: 'absolute', top: down, width: '100%' }} />);
    }
  }
  const isEmpty = isCounted && lines === 0;
  // A few rows on a page have nothing below them unless the view says so.
  const hasFoot = !isEmpty && !groups && !isPlain && (limit === Infinity || view.columns.some((column) => column.total));

  return (
    <Scroller ref={setScroller} onScroll={handleScroll} onContextMenu={handleMenu} onPointerDownCapture={hearOwn} onMouseDown={onMouseDown} onClick={onClick}>
      <Whole
        style={{
          height: isEmpty ? '100%' : ROW * (lines + 1) + (hasFoot ? ROW : 0),
          userSelect: picks.isOpen ? 'none' : undefined,
          width,
        }}
      >
        {!isPlain && <Head columns={columns} isPicking={picks.isOpen} count={total?.count ?? 0} onResize={setResized} />}
        {sorry && <Sorry role="status">{sorry}</Sorry>}
        {isEmpty ? (
          <Nothing style={{ width: scroller?.clientWidth }}>
            <Empty />
          </Nothing>
        ) : (
          shown
        )}
        {hasFoot && <Foot columns={columns} group={total} isPicking={picks.isOpen} isLast style={{ bottom: 0, marginTop: 'auto', position: 'sticky', zIndex: 2 }} />}
      </Whole>
      {scroller && !isPlain && <Tip within={scroller} />}
      {edited && (
        <Edit
          key={`${edited.row.id} ${edited.column.field.name}`}
          kind={kind}
          field={edited.column.field}
          row={edited.row}
          anchor={edited.element}
          typed={edited.typed}
          onDone={handleDone}
        />
      )}
    </Scroller>
  );
};
