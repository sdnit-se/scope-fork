import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useStore } from 'jotai';
import { type DragEvent, useEffect, useMemo, useRef, useState } from 'react';
import { type Field, scope } from 'scope';
import { LightButton } from 'twenty-ui/components/input';
import { IconPlus } from 'twenty-ui/icon';
import { themeCssVariables } from 'twenty-ui/theme';
import { Key } from 'ts-key-enum';

import { moved } from '@/records/arrange/changes';
import { fieldOf, mayBegin } from '@/records/kinds';
import { see, seen, useRows } from '@/records/seen';
import { doneState, useSorry } from '@/records/useSave';
import { askedFor, type Row } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { PageFocusId } from '@/types/PageFocusId';
import { useUserTimezone } from '@/ui/input/components/internal/date/hooks/useUserTimezone';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';
import { Card, useCards } from '@/lists/Card';
import { beginningOf, everyGroup, type Part, partsOf, partWords, placesFor, withinGroup } from '@/lists/groups';
import { LANE_WIDTH, LaneHead } from '@/lists/LaneHead';
import { useTotals } from '@/lists/totals';
import { moves, whenFree } from 'scope';
import { useList, usePicks } from '@/lists/useList';
import { useNew } from '@/lists/useNew';
import { useSay } from '@/lists/useSay';
import { useTakeBack } from '@/lists/useTakeBack';
import { both, type Groups } from '@/lists/view';

/** Cards that show in a column at first, and that come with each turn to its end. */
const MORE = 10;

const All = styled.div`
  box-sizing: border-box;
  display: flex;
  height: 100%;
  margin-left: ${themeCssVariables.spacing[2]};
  overflow: auto;
`;

const Lane = styled.section`
  box-sizing: border-box;
  border-right: 1px solid ${themeCssVariables.border.color.light};
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  min-height: 100%;
  height: max-content;
  padding: 0 ${themeCssVariables.spacing[2]};

  & > header {
    align-items: center;
    background: ${themeCssVariables.background.primary};
    color: ${themeCssVariables.font.color.tertiary};
    display: flex;
    flex-shrink: 0;
    gap: ${themeCssVariables.spacing[2]};
    height: 40px;
    position: sticky;
    top: 0;
    white-space: nowrap;
    z-index: 2;
  }

  & > header > span:last-of-type {
    display: flex;
    background: inherit;
    opacity: 0;
    pointer-events: none;
    position: absolute;
    right: 0;
  }

  &:hover > header > span:last-of-type,
  & > header:focus-within > span:last-of-type {
    opacity: 1;
    pointer-events: auto;
  }

  &[data-over='before'] {
    box-shadow: inset 2px 0 0 ${themeCssVariables.color.blue};
  }

  &[data-over='after'] {
    box-shadow: inset -2px 0 0 ${themeCssVariables.color.blue};
  }

  & > hr {
    background: ${themeCssVariables.color.blue};
    border: none;
    flex-shrink: 0;
    height: 2px;
    margin: 0 0 6px;
    width: 100%;
  }
`;

/** Cards on their way to another place, which show there before the server has said so. */
type Moving = { ids: string[]; to: string | null; at: number };

type LaneProps = {
  part: Part;
  by: Field;
  groups: Groups;
  card: ReturnType<typeof useCards>['card'];
  moving?: Moving;
  dragged?: string[];
  /** The column that somebody carries by its name to another place. */
  carried?: Part['key'];
  here?: string;
  width: number;
  onHold: (width?: number) => void;
  onDrag: (ids: string[] | undefined) => void;
  onCarry: (key: Part['key'] | undefined) => void;
  /** What is dragged comes to stand at `at` among the other cards of a column, of which `own` are there now. */
  onDrop: (part: Part, at: number, own: Row[]) => void;
};

const OneLane = ({ part, by, groups, card, moving, dragged, carried, here, width, onHold, onDrag, onCarry, onDrop }: LaneProps) => {
  const store = useStore();
  const { place, kind, view, where, order, trashed, set } = useList();
  const picks = usePicks(place);
  const makeNew = useNew();
  const [many, setMany] = useState(MORE);
  const [over, setOver] = useState<number>();
  const [isLaneOver, setIsLaneOver] = useState(false);
  const cards = useRef<HTMLDivElement>(null);
  const { userTimezone: zone } = useUserTimezone();
  const within = withinGroup(groups, by, part.key);
  // One that comes from the left lands on the right side of the one it is let go on, or none would come to stand last.
  const keys = groups.shown ?? everyGroup(by);
  const [from, to] = [carried === undefined ? -1 : keys.indexOf(carried), keys.indexOf(part.key)];
  const side = from < 0 || to < 0 || from === to ? undefined : from < to ? 'after' : 'before';
  /** What a new record has to have to stand here, where the test alone does not say it. */
  const valueIn = ({ key, group }: Part) =>
    key === null ? {} : by.type === 'link' ? { [by.name]: group?.key ?? null } : by.type === 'date' || by.type === 'time' ? { [by.name]: beginningOf(by, key, zone) } : {};
  // One more than shows, so that "more" is only said when there is more.
  const { rows } = useRows(kind.name, { fields: askedFor(kind, [...card.columns.map(({ field }) => field.name), groups.by, 'place', 'trashed_at']), where: both(where, within), order, trashed, limit: many + 1 });

  const shown = useMemo(() => {
    const own = (rows ?? []).slice(0, many);
    if (!moving) return own;
    const rest = own.filter(({ id }) => !moving.ids.includes(id));
    if (moving.to !== part.key) return rest;
    return rest.toSpliced(moving.at, 0, ...moving.ids.flatMap((id) => seen(store, id) ?? []));
  }, [rows, many, moving, part.key, store]);
  const isMore = (rows?.length ?? 0) > many;
  const onNew = mayBegin(kind) && !trashed ? () => void makeNew(kind, both(view.ask.where, within), valueIn(part)) : undefined;

  const end = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!end.current || !isMore) return;
    const watch = new IntersectionObserver(([one]) => one.isIntersecting && setMany((was) => was + MORE));
    watch.observe(end.current);
    return () => watch.disconnect();
  }, [isMore, many]);

  /** Before which card something would land, by how far down it is held. */
  const placeAt = (event: DragEvent) => {
    const all = [...(cards.current?.querySelectorAll<HTMLElement>('[data-card]') ?? [])];
    const at = all.findIndex((one) => {
      const { top, height } = one.getBoundingClientRect();
      return event.clientY < top + height / 2;
    });
    return at < 0 ? all.length : at;
  };

  return (
    <Lane
      style={{ width }}
      data-lane={String(part.key)}
      data-over={isLaneOver ? side : undefined}
      onDragOver={(event) => {
        if (!dragged && !side) return;
        event.preventDefault();
        if (side) setIsLaneOver(true);
        else setOver(placeAt(event));
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node)) return;
        setOver(undefined);
        setIsLaneOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(undefined);
        setIsLaneOver(false);
        if (side) return set({ groups: { ...groups, shown: moved(keys, from, to) } });
        const at = shown.slice(0, placeAt(event)).filter(({ id }) => !dragged?.includes(id)).length;
        onDrop(part, at, shown);
      }}
    >
      <LaneHead
        part={part}
        by={by}
        groups={groups}
        onHold={onHold}
        onCarry={onCarry}
        onNew={onNew}
      />
      <div ref={cards}>
        {shown.map(({ id }, n) => (
          <div key={id}>
            {over === n && <hr style={{ background: 'var(--t-color-blue)', border: 0, height: 2, margin: '0 0 6px' }} />}
            <div
              data-card={id}
              data-row={id}
              draggable={kind.may.includes('change') && by.sets && !trashed}
              style={{ opacity: dragged?.includes(id) ? 0.4 : 1, paddingBottom: 8 }}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', id);
                // A picked card takes the others that are picked along.
                onDrag(picks.has(id) && !picks.all ? picks.ids : [id]);
              }}
              onDragEnd={() => onDrag(undefined)}
            >
              <Card {...card} id={id} isPicked={picks.has(id)} isHere={here === id} />
            </div>
          </div>
        ))}
        {over !== undefined && over >= shown.length && <hr style={{ background: 'var(--t-color-blue)', border: 0, height: 2, margin: '0 0 6px' }} />}
        {isMore && (
          <button ref={end} type="button" onClick={() => setMany(many + MORE)} style={{ background: 'none', border: 0, color: 'var(--t-font-color-tertiary)', cursor: 'pointer', font: 'inherit', padding: 8, width: '100%' }}>
            {t`Load more`}
          </button>
        )}
        {onNew && !isMore && (
          <LightButton emphasis="subtle" size="sm" startIcon={<IconPlus />} onClick={onNew}>
            {t`New`}
          </LightButton>
        )}
      </div>
    </Lane>
  );
};

/** Records in columns, by a choice or whom they belong to. A card that is dragged changes that, and its place, in one go. */
export const Board = () => {
  const { place, kind, view, where, trashed, order } = useList();
  const picks = usePicks(place);
  const store = useStore();
  const sorry = useSorry();
  const say = useSay();
  const takeBack = useTakeBack(kind.name, `${place}:${view.id}`);
  const { i18n } = useLingui();
  const { userTimezone: zone } = useUserTimezone();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const { card, ears, editor, isEditing } = useCards();
  const [dragged, setDragged] = useState<string[]>();
  const [carried, setCarried] = useState<Part['key']>();
  const [moving, setMoving] = useState<Moving>();
  const [held, setHeld] = useState<number>();
  const [here, setHere] = useState<string>();
  const all = useRef<HTMLDivElement>(null);

  const groups = view.groups;
  const by = groups ? fieldOf(kind, groups.by) : undefined;
  const { total } = groups ?? {};
  const counted = useTotals(groups && by ? { kind: kind.name, where, trashed, by: by.name, per: groups.per, columns: total?.field ? [{ field: total.field, total: total.total }] : [] } : {});
  const parts = useMemo(() => (groups && by ? partsOf(groups, by, counted) : []), [groups, by, counted]);
  const isPlaced = fieldOf(kind, 'place')?.sets === true && order[0] === 'place';

  const drop: LaneProps['onDrop'] = async (part, at, own) => {
    if (!dragged || !groups || !by) return;
    setDragged(undefined);
    const isOwn = (id: string) => own.some((one) => one.id === id);
    const rows = own.filter(({ id }) => !dragged.includes(id));
    // One that is let go where it was stays as it is.
    if (dragged.every(isOwn) && rows.map(({ id }) => id).toSpliced(at, 0, ...dragged).join() === own.map(({ id }) => id).join()) return;
    const valueOf = (was: unknown) => (part.key === null ? null : by.type === 'flag' ? part.key === 'true' : beginningOf(by, part.key, zone, was));
    const places = new Map(isPlaced ? placesFor(dragged, at, rows).map(({ id, place }) => [id, place]) : []);
    const real = [...new Set([...dragged, ...places.keys()])].flatMap((id) => {
      const row = seen(store, id);
      const was = row?.[by.name];
      const old = typeof was === 'object' && was !== null && 'id' in was ? was.id : (was ?? null);
      const value = valueOf(was);
      // A column of a month holds many days, and one that stays in it keeps its own.
      const isMoved = dragged.includes(id) && !isOwn(id) && old !== value;
      const set = { ...(isMoved && { [by.name]: value }), ...(places.has(id) && { place: places.get(id) }) };
      return Object.keys(set).length > 0 ? [{ kind: kind.name, id, set, ...(isMoved && row && { from: { [by.name]: old } }) }] : [];
    });
    if (real.length === 0) return;
    const mine = { ids: dragged, to: part.key, at };
    moves();
    setMoving(mine);
    // Somebody may have the next card in their hand by then, or have dropped it.
    const letGo = () => whenFree(() => setMoving((now) => (now === mine ? undefined : now)));
    try {
      const calls = [(await scope.change(real)).id];
      store.set(doneState, (was) => [...was, calls]);
      see(store, kind.name, real.map(({ id, set }) => ({ id, ...set, ...(by.type === 'link' && by.name in set && { [by.name]: part.group?.key ?? null }) })));
      // The columns hear of it by themselves within a moment.
      setTimeout(letGo, 250);
      // A card that slipped out of somebody's hand goes back with one press.
      if (real.some(({ from }) => from)) {
        const to = partWords({ field: by, groups, part, locale: i18n.locale });
        say(t`Moved to ${to}`, () => takeBack(calls));
      }
    } catch (error) {
      letGo();
      sorry(error, kind.name);
    }
  };

  const handleKey = (event: KeyboardEvent) => {
    if (isEditing || (event.target as HTMLElement).closest('input, textarea, [contenteditable], [role="menu"], [role="listbox"]')) return;
    // Whoever holds Ctrl+Z a moment too long means it once.
    if (event.repeat && !event.key.startsWith('Arrow')) return;
    const lanes = [...(all.current?.querySelectorAll('[data-lane]') ?? [])].map((lane) => [...lane.querySelectorAll<HTMLElement>('[data-card]')]);
    const x = lanes.findIndex((lane) => lane.some((card) => card.dataset.card === here));
    const y = x < 0 ? -1 : lanes[x].findIndex((card) => card.dataset.card === here);
    const go = (to: HTMLElement | undefined) => {
      event.preventDefault();
      if (!to) return;
      setHere(to.dataset.card);
      to.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    if (event.key.startsWith('Arrow') && x < 0) go(lanes.find((lane) => lane.length > 0)?.[0]);
    else if (event.key === Key.ArrowDown) go(lanes[x][y + 1]);
    else if (event.key === Key.ArrowUp) go(lanes[x][y - 1]);
    else if (event.key === Key.ArrowLeft || event.key === Key.ArrowRight) {
      const next = (event.key === Key.ArrowLeft ? lanes.slice(0, x).reverse() : lanes.slice(x + 1)).find((lane) => lane.length > 0);
      go(next?.[Math.min(y, next.length - 1)]);
    } else if (event.key === Key.Escape) {
      setHere(undefined);
      picks.none();
    } else if (here && event.key === Key.Enter) openRecordInSidePanel({ recordId: here, objectNameSingular: kind.name });
    else if (here && event.key.toLowerCase() === 'x' && !event.ctrlKey && !event.metaKey) picks.toggle([here], !picks.has(here));
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
      event.preventDefault();
      void takeBack();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      picks.set({ all: true, ids: [] });
    }
  };
  useHotkeysOnFocusedElement({ keys: ['*'], callback: handleKey, focusId: PageFocusId.RecordIndex, dependencies: [handleKey], options: { enableOnFormTags: false, enableOnContentEditable: false, preventDefault: false } });

  if (!groups || !by) return null;
  return (
    <All ref={all} {...ears}>
      {parts.map((part) => (
        <OneLane key={String(part.key)} part={part} by={by} groups={groups} card={card} moving={moving} dragged={dragged} carried={carried} here={here} width={held ?? groups.width ?? LANE_WIDTH} onHold={setHeld} onDrag={setDragged} onCarry={setCarried} onDrop={drop} />
      ))}
      {editor}
    </All>
  );
};
