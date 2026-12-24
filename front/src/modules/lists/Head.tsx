import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconArrowDown, IconArrowUp, IconPlus } from 'twenty-ui/icon';
import { Checkbox } from 'twenty-ui/primitives/input';

import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { Edge } from '@/lists/Edge';
import { FieldChoices, FieldIcon } from '@/lists/Fields';
import { checkClass, headClass, ROW, stuckClass, TRAIL } from '@/lists/styles';
import { useList, usePicks } from '@/lists/useList';
import { LEAST_WIDTH, maySort, shownFields, type Shown, sortOf } from '@/lists/view';
import { word } from '~/areas/word';

type HeadProps = {
  columns: Shown[];
  isPicking: boolean;
  count: number;
  onResize: (preview?: { field: string; width: number }) => void;
};

/** The names of the columns. One sorts by them, drags them to another place, makes them wider, and adds more. */
export const Head = ({ columns, isPicking, count, onResize }: HeadProps) => {
  const list = useList();
  const { place, kind, view, order, set, tryOut } = list;
  const picks = usePicks(place);
  const [moved, setMoved] = useState<{ field: string; over?: string }>();
  const sorted = sortOf(order[0]);
  const isSorted = view.ask.order !== undefined && view.ask.order.length > 0;

  const drop = (over: string) => {
    if (!moved || moved.field === over) return;
    const one = view.columns.find(({ field }) => field === moved.field);
    const rest = view.columns.filter(({ field }) => field !== moved.field);
    const at = rest.findIndex(({ field }) => field === over);
    if (one) set({ columns: rest.toSpliced(at, 0, one) });
  };
  const isAll = picks.all && picks.ids.length === 0;
  const hidden = shownFields(kind).filter(({ name }) => !view.columns.some(({ field }) => field === name));

  return (
    <div
      style={{ display: 'flex', height: ROW, position: 'sticky', top: 0, zIndex: 3 }}
    >
      {isPicking && (
        <div className={checkClass} style={{ height: ROW - 1 }}>
          <Checkbox
            hoverable
            checked={isAll}
            indeterminate={!isAll && (picks.all || picks.ids.length > 0)}
            disabled={count === 0}
            onCheckedChange={() => (picks.all || picks.ids.length > 0 ? picks.none() : picks.set({ all: true, ids: [] }))}
            aria-label={t`Select all rows`}
          />
        </div>
      )}
      {columns.map(({ field, width }, n) => (
        <div
          key={field.name}
          className={n === 0 ? `${headClass} ${stuckClass}` : headClass}
          style={{ width, ...(n === 0 && { position: 'sticky' }) }}
          title={word(field.words)}
          draggable={n > 0}
          data-over={moved?.over === field.name || undefined}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move';
            setMoved({ field: field.name });
          }}
          onDragOver={(event) => {
            if (!moved || n === 0) return;
            event.preventDefault();
            if (moved.over !== field.name) setMoved({ ...moved, over: field.name });
          }}
          onDrop={() => drop(field.name)}
          onDragEnd={() => setMoved(undefined)}
          onClick={({ target }) => {
            if ((target as Element).closest('[role="separator"]') || !maySort(field)) return;
            tryOut({ order: [isSorted && sorted.field === field.name && !sorted.down ? `-${field.name}` : field.name] });
          }}
        >
          <FieldIcon field={field} />
          <span>{word(field.words)}</span>
          {isSorted && sorted.field === field.name && (sorted.down ? <IconArrowDown size={14} /> : <IconArrowUp size={14} />)}
          <Edge
            width={width}
            least={LEAST_WIDTH}
            onHold={(width) => onResize(width === undefined ? undefined : { field: field.name, width })}
            onDone={(width) => set({ columns: view.columns.map((one) => (one.field === field.name ? { ...one, width } : one)) })}
          />
        </div>
      ))}
      <DropdownRoot dropdownId={`${place}-add-column`} type="picker">
        <Dropdown.Trigger
          render={
            <button type="button" aria-label={t`Add column`} className={headClass} style={{ borderLeft: 0, borderRight: 0, borderTop: 0, flexGrow: 1, width: TRAIL }}>
              <IconPlus size={16} />
            </button>
          }
        />
        <DropdownContent align="start">
          <FieldChoices closes kind={kind} fields={hidden} onPick={({ name }) => set({ columns: [...view.columns, { field: name }] })} />
        </DropdownContent>
      </DropdownRoot>
    </div>
  );
};
