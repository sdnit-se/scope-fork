import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Field } from 'scope';
import { LightIconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconArrowDown, IconArrowsSort, IconArrowUp, IconPlus } from 'twenty-ui/icon';
import { Checkbox } from 'twenty-ui/primitives/input';

import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { Edge } from '@/lists/Edge';
import { FieldChoices, FieldIcon } from '@/lists/Fields';
import { checkClass, headClass, ROW, stuckClass, TRAIL } from '@/lists/styles';
import { TestMenu, useTests } from '@/lists/TestMenu';
import { testOf } from '@/lists/tests';
import { useList, usePicks } from '@/lists/useList';
import { LEAST_WIDTH, maySort, shownFields, type Shown, sortOf } from '@/lists/view';
import { moved } from '@/records/arrange/changes';
import { word } from '~/areas/word';

/** The name of a column. A click opens a box to look for something in it, and the arrow beside it turns the order. */
const Name = ({ field }: { field: Field }) => {
  const list = useList();
  const { place, kind, view, tryOut } = list;
  const { tests, change, end } = useTests(list);
  const at = tests.findIndex((one) => testOf(one)?.field.split('.')[0] === field.name);
  const fieldLabel = word(field.words);
  const sorted = sortOf(view.ask.order?.[0] ?? '');
  const isSorted = sorted.field === field.name;
  // Of days and amounts one wants the latest and the most first.
  const isDown = isSorted ? !sorted.down : ['date', 'time', 'number', 'money'].includes(field.type);
  const Arrow = !isSorted ? IconArrowsSort : sorted.down ? IconArrowDown : IconArrowUp;

  return (
    <>
      <DropdownRoot dropdownId={`${place}-head-${field.name}`} type="picker" onOpenChange={end}>
        <Dropdown.Trigger
          render={
            <button type="button" data-name data-tested={at >= 0 || undefined} title={fieldLabel}>
              <FieldIcon field={field} />
              <span>{fieldLabel}</span>
            </button>
          }
        />
        <DropdownContent align="start" sideOffset={0} width={GenericDropdownContentWidth.ExtraLarge}>
          <TestMenu kind={kind} field={field} where={tests[at]} onChange={(next) => change(at < 0 ? tests.length : at, next)} />
        </DropdownContent>
      </DropdownRoot>
      {maySort(field) && (
        <LightIconButton
          size="sm"
          emphasis="subtle"
          data-sorted={isSorted || undefined}
          aria-label={isDown ? t`Sort ${fieldLabel} descending` : t`Sort ${fieldLabel} ascending`}
          onClick={() => tryOut({ order: [isDown ? `-${field.name}` : field.name] })}
        >
          <Arrow />
        </LightIconButton>
      )}
    </>
  );
};

type HeadProps = {
  columns: Shown[];
  isPicking: boolean;
  count: number;
  onResize: (preview?: { field: string; width: number }) => void;
};

/** The names of the columns. One looks for something in them, sorts by them, drags them to another place, makes them wider, and adds more. */
export const Head = ({ columns, isPicking, count, onResize }: HeadProps) => {
  const { place, kind, view, set } = useList();
  const picks = usePicks(place);
  const [held, setHeld] = useState<{ field: string; over?: string }>();

  const drop = (over: string) => {
    if (!held || held.field === over) return;
    const placeOf = (name: string) => view.columns.findIndex(({ field }) => field === name);
    if (placeOf(held.field) >= 0) set({ columns: moved(view.columns, placeOf(held.field), placeOf(over)) });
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
          draggable={n > 0}
          data-over={held?.over === field.name ? (columns.findIndex((one) => one.field.name === held.field) < n ? 'after' : 'before') : undefined}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move';
            setHeld({ field: field.name });
          }}
          onDragOver={(event) => {
            if (!held || n === 0) return;
            event.preventDefault();
            if (held.over !== field.name) setHeld({ ...held, over: field.name });
          }}
          onDrop={() => drop(field.name)}
          onDragEnd={() => setHeld(undefined)}
        >
          <Name field={field} />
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
