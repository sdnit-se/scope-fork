import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useStore } from 'jotai';
import { type DragEvent, memo, type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { type Field, type Kind, scope } from 'scope';
import { IconEye, IconEyeOff, IconPlus } from 'twenty-ui/icon';
import { Checkbox, Button } from 'twenty-ui/primitives/input';
import { Tooltip } from 'twenty-ui/primitives/surfaces';
import { themeCssVariables } from 'twenty-ui/theme';
import { Key } from 'ts-key-enum';

import { useOpenCommandMenuDropdownAtCursor } from '@/command-menu-item/hooks/useOpenCommandMenuDropdownAtCursor';
import { RecordChip } from '@/object-record/components/RecordChip';
import { RecordCard } from '@/object-record/record-card/components/RecordCard';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { fieldOf } from '@/records/kinds';
import { see, seen, useRows } from '@/records/seen';
import { useSave, useSorry } from '@/records/useSave';
import { isEmpty, mayEdit, type Row } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { PageFocusId } from '@/types/PageFocusId';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { type Draw, useCells } from '@/lists/cells';
import { Edit } from '@/lists/Edit';
import { FieldIcon } from '@/lists/Fields';
import { Figure } from '@/lists/Foot';
import { type Part, PartName, partsOf, withinGroup } from '@/lists/groups';
import { type Group, useTotals } from '@/lists/totals';
import { useList, usePicks } from '@/lists/useList';
import { useNew } from '@/lists/useNew';
import { useStill } from '@/lists/useStill';
import { both, columnsOf, type Groups, type Shown as Column } from '@/lists/view';
import { word } from '~/areas/word';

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

  & > header > button {
    margin-left: auto;
    opacity: 0;
  }

  &:hover > header > button {
    opacity: 1;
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

const Header = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  height: 32px;
  justify-content: space-between;
  padding: 0 ${themeCssVariables.spacing[2]};

  & > span {
    display: flex;
    min-width: 0;
  }

  & > div {
    align-items: center;
    display: flex;
  }
`;

const Values = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 ${themeCssVariables.spacing[2]} ${themeCssVariables.spacing[2]};

  & > div {
    align-items: center;
    border-radius: ${themeCssVariables.border.radius.sm};
    color: ${themeCssVariables.font.color.primary};
    display: flex;
    gap: ${themeCssVariables.spacing[1]};
    height: 24px;
    min-width: 0;
    overflow: hidden;
    padding: 0 2px;
  }

  & > div:hover {
    background: ${themeCssVariables.background.transparent.light};
  }

  & svg {
    color: ${themeCssVariables.font.color.tertiary};
  }
`;

type CardProps = {
  kind: Kind;
  id: string;
  columns: Column[];
  draw: Draw;
  isCompact: boolean;
  isPicked: boolean;
  isHere: boolean;
  onPick: (id: string) => void;
  onEdit: (id: string, field: Field, element: HTMLElement) => void;
};

const Card = memo(({ kind, id, columns, draw, isCompact, isPicked, isHere, onPick, onEdit }: CardProps) => {
  const row = useAtomFamilyStateValue(recordStoreFamilyState, id) as Row | null | undefined;
  const [isOpen, setIsOpen] = useState(false);
  if (!row) return null;
  return (
    <RecordCard data-selected={isPicked} data-focused={isHere}>
      <Header>
        <span>
          <RecordChip objectNameSingular={kind.name} record={{ ...row, __typename: kind.name }} variant="ghost" isBold size="sm" triggerEvent="CLICK" />
        </span>
        <div>
          {isCompact && (
            <button type="button" className="compact-icon-container" aria-label={t`Show fields`} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', display: 'flex' }} onClick={() => setIsOpen(!isOpen)}>
              {isOpen ? <IconEyeOff size={14} /> : <IconEye size={14} />}
            </button>
          )}
          <div className="checkbox-container" data-check="">
            <Checkbox hoverable checked={isPicked} onCheckedChange={() => onPick(id)} />
          </div>
        </div>
      </Header>
      {(!isCompact || isOpen) && (
        <Values>
          {columns
            .filter(({ field }) => field.name !== kind.label)
            .map(({ field }) => (
              <div
                key={field.name}
                title={isEmpty(field, row) ? word(field.words) : undefined}
                onClick={(event) => !(event.target as HTMLElement).closest('a, button, [data-clickable]') && onEdit(id, field, event.currentTarget)}
              >
                <Tooltip content={word(field.words)}>
                  <span style={{ display: 'flex' }}>
                    <FieldIcon field={field} size={14} />
                  </span>
                </Tooltip>
                {draw(kind, field, row)}
              </div>
            ))}
        </Values>
      )}
    </RecordCard>
  );
});

/** Cards on their way to another place, which show there before the server has said so. */
type Moving = { ids: string[]; to: string | null; at: number };

type LaneProps = {
  part: Part;
  by: Field;
  groups: Groups;
  columns: Column[];
  draw: Draw;
  moving?: Moving;
  dragged?: string[];
  here?: string;
  onDrag: (ids: string[] | undefined) => void;
  onDrop: (part: Part, at: number, rows: Row[]) => void;
  onEdit: CardProps['onEdit'];
};

const OneLane = ({ part, by, groups, columns, draw, moving, dragged, here, onDrag, onDrop, onEdit }: LaneProps) => {
  const { i18n } = useLingui();
  const store = useStore();
  const { place, kind, view, where, order, trashed } = useList();
  const picks = usePicks(place);
  const makeNew = useNew();
  const [many, setMany] = useState(MORE);
  const [over, setOver] = useState<number>();
  const cards = useRef<HTMLDivElement>(null);
  const within = withinGroup(groups, by, part.key);
  // One more than shows, so that "more" is only said when there is more.
  const { rows } = useRows(kind.name, { fields: [...columns.map(({ field }) => field.name), groups.by, 'place', 'trashed_at'].filter((name) => fieldOf(kind, name)), where: both(where, within), order, trashed, limit: many + 1 });

  const shown = useMemo(() => {
    const own = (rows ?? []).slice(0, many);
    if (!moving) return own;
    const rest = own.filter(({ id }) => !moving.ids.includes(id));
    if (moving.to !== part.key) return rest;
    return rest.toSpliced(moving.at, 0, ...moving.ids.flatMap((id) => seen(store, id) ?? []));
  }, [rows, many, moving, part.key, store]);
  const isMore = (rows?.length ?? 0) > many;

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
  const pick = useStill((id: string) => picks.toggle([id], !picks.has(id)));

  return (
    <Lane
      style={{ width: groups.width ?? 200 }}
      data-lane={String(part.key)}
      onDragOver={(event) => {
        if (!dragged) return;
        event.preventDefault();
        setOver(placeAt(event));
      }}
      onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node) && setOver(undefined)}
      onDrop={(event) => {
        event.preventDefault();
        const at = shown.slice(0, placeAt(event)).filter(({ id }) => !dragged?.includes(id)).length;
        setOver(undefined);
        onDrop(part, at, shown.filter(({ id }) => !dragged?.includes(id)));
      }}
    >
      <header>
        <PartName field={by} groups={groups} part={part} locale={i18n.locale} />
        <LaneTotal kind={kind} groups={groups} group={part.group} />
        {kind.may.includes('make') && (
          <Button size="sm" variant="ghost" aria-label={t`New`} onClick={() => void makeNew(kind, both(view.ask.where, within), part.key === null ? {} : by.type === 'link' ? { [by.name]: part.group?.key ?? null } : {})}>
            <IconPlus size={14} />
          </Button>
        )}
      </header>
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
              <Card kind={kind} id={id} columns={columns} draw={draw} isCompact={groups.compact ?? false} isPicked={picks.has(id)} isHere={here === id} onPick={pick} onEdit={onEdit} />
            </div>
          </div>
        ))}
        {over !== undefined && over >= shown.length && <hr style={{ background: 'var(--t-color-blue)', border: 0, height: 2, margin: '0 0 6px' }} />}
        {isMore && (
          <button ref={end} type="button" onClick={() => setMany(many + MORE)} style={{ background: 'none', border: 0, color: 'var(--t-font-color-tertiary)', cursor: 'pointer', font: 'inherit', padding: 8, width: '100%' }}>
            {t`Load more`}
          </button>
        )}
      </div>
    </Lane>
  );
};

const LaneTotal = ({ kind, groups, group }: { kind: Kind; groups: Groups; group: Group | undefined }) => {
  const { total } = groups;
  const none: Group = { key: null, count: 0 };
  return (
    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
      <Figure field={total?.field ? fieldOf(kind, total.field) : undefined} column={{ field: total?.field ?? '', total: total?.total ?? 'count' }} group={group ?? none} />
      {total && total.total !== 'count' && ` · ${group?.count ?? 0}`}
    </span>
  );
};

/** Records in columns, by a choice or whom they belong to. A card that is dragged changes that, and its place, in one go. */
export const Board = () => {
  const { place, kind, view, where, trashed, order } = useList();
  const picks = usePicks(place);
  const store = useStore();
  const save = useSave();
  const sorry = useSorry();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const { openCommandMenuDropdownAtCursor } = useOpenCommandMenuDropdownAtCursor();
  const { draw, onMouseDown, onClick } = useCells();
  const [dragged, setDragged] = useState<string[]>();
  const [moving, setMoving] = useState<Moving>();
  const [edited, setEdited] = useState<{ row: Row; field: Field; element: HTMLElement }>();
  const [here, setHere] = useState<string>();
  const all = useRef<HTMLDivElement>(null);
  const columns = useMemo(() => columnsOf(kind, view), [kind, view]);

  const groups = view.groups;
  const by = groups ? fieldOf(kind, groups.by) : undefined;
  const { total } = groups ?? {};
  const counted = useTotals(groups && by ? { kind: kind.name, where, trashed, by: by.name, per: groups.per, columns: total?.field ? [{ field: total.field, total: total.total }] : [] } : {});
  const parts = useMemo(() => (groups && by ? partsOf(groups, by, counted) : []), [groups, by, counted]);
  const isPlaced = fieldOf(kind, 'place')?.sets === true && order[0] === 'place';

  const drop = async (part: Part, at: number, rows: Row[]) => {
    if (!dragged || !groups || !by) return;
    const value = part.key === null ? null : by.type === 'flag' ? part.key === 'true' : part.key;
    const [before, after] = [rows[at - 1]?.place, rows[at]?.place].map((one) => (typeof one === 'number' ? one : undefined));
    // Between its neighbours, or a step above the first or below the last.
    const from = before ?? (after ?? 0) - dragged.length - 1;
    const step = ((after ?? from + dragged.length + 1) - from) / (dragged.length + 1);
    const changes = dragged.map((id, n) => {
      const was = seen(store, id)?.[by.name];
      const old = typeof was === 'object' && was !== null && 'id' in was ? was.id : (was ?? null);
      return { kind: kind.name, id, set: { ...(old !== value && { [by.name]: value }), ...(isPlaced && { place: from + step * (n + 1) }) }, ...(old !== value && { from: { [by.name]: old } }) };
    });
    const real = changes.filter(({ set }) => Object.keys(set).length > 0);
    setDragged(undefined);
    if (real.length === 0) return;
    setMoving({ ids: dragged, to: part.key, at });
    try {
      await scope.change(real);
      see(store, kind.name, real.map(({ id, set }) => ({ id, ...set, ...(by.type === 'link' && by.name in set && { [by.name]: part.group?.key ?? null }) })));
      // The columns hear of it by themselves within a moment.
      setTimeout(() => setMoving(undefined), 250);
    } catch (error) {
      setMoving(undefined);
      sorry(error, kind.name);
    }
  };

  const edit = useStill((id: string, field: Field, element: HTMLElement) => {
    const row = seen(store, id);
    if (!row || !mayEdit(kind, field, row)) return;
    if (field.type === 'flag') void save(kind.name, id, { [field.name]: row[field.name] !== true });
    else setEdited({ row, field, element });
  });

  const handleKey = (event: KeyboardEvent) => {
    if (edited || (event.target as HTMLElement).closest('input, textarea, [contenteditable], [role="menu"], [role="listbox"]')) return;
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
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault();
      picks.set({ all: true, ids: [] });
    }
  };
  useHotkeysOnFocusedElement({ keys: ['*'], callback: handleKey, focusId: PageFocusId.RecordIndex, dependencies: [handleKey], options: { enableOnFormTags: false, enableOnContentEditable: false, preventDefault: false } });

  const handleMenu = (event: MouseEvent<HTMLElement>) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>('[data-card]')?.dataset.card;
    if (id && openCommandMenuDropdownAtCursor(event) && !picks.has(id)) picks.set({ all: false, ids: [id] });
  };

  if (!groups || !by) return null;
  return (
    <All ref={all} onContextMenu={handleMenu} onMouseDown={onMouseDown} onClick={onClick}>
      {parts.map((part) => (
        <OneLane key={String(part.key)} part={part} by={by} groups={groups} columns={columns} draw={draw} moving={moving} dragged={dragged} here={here} onDrag={setDragged} onDrop={(...all) => void drop(...all)} onEdit={edit} />
      ))}
      {edited && <Edit key={`${edited.row.id} ${edited.field.name}`} kind={kind} field={edited.field} row={edited.row} anchor={edited.element} onDone={() => setEdited(undefined)} />}
    </All>
  );
};
