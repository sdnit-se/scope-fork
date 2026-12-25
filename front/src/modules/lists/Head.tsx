import { t } from '@lingui/core/macro';
import { useState } from 'react';
import { type Field } from 'scope';
import { LightIconButton } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconArrowDown, IconArrowUp, IconFilter, IconPlus } from 'twenty-ui/icon';
import { Checkbox } from 'twenty-ui/primitives/input';

import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { Edge } from '@/lists/Edge';
import { FieldChoices, FieldIcon } from '@/lists/Fields';
import { checkClass, headClass, ROW, stuckClass, TRAIL } from '@/lists/styles';
import { TestMenu, useTests } from '@/lists/TestMenu';
import { testOf, testsIn } from '@/lists/tests';
import { same, useList, usePicks } from '@/lists/useList';
import { LEAST_WIDTH, maySort, shownFields, type Shown, sortOf } from '@/lists/view';
import { moved } from '@/records/arrange/changes';
import { word } from '~/areas/word';

/** The name of a column. A click sorts by it and the next one turns the order, and the funnel that shows beside it opens a box to look for something in it. */
const Name = ({ field }: { field: Field }) => {
  const list = useList();
  const { place, kind, view, kept, tryOut } = list;
  const { tests, change, end } = useTests(list);
  const at = tests.findIndex((one) => testOf(one)?.field.split('.')[0] === field.name);
  // What the list itself asks for is no news.
  const isLookedFor = at >= 0 && !testsIn(kept.ask.where).some((one) => same(one, tests[at]));
  const fieldLabel = word(field.words);
  const sorted = sortOf(view.ask.order?.[0] ?? '');
  const isSorted = sorted.field === field.name;
  const isDown = isSorted && !sorted.down;
  const Arrow = sorted.down ? IconArrowDown : IconArrowUp;

  return (
    <>
      <button
        type="button"
        data-name
        title={fieldLabel}
        aria-label={!maySort(field) ? undefined : isDown ? t`Sort ${fieldLabel} descending` : t`Sort ${fieldLabel} ascending`}
        onClick={() => maySort(field) && tryOut({ order: [isDown ? `-${field.name}` : field.name] })}
      >
        <FieldIcon field={field} />
        <span>{fieldLabel}</span>
        {isSorted && <Arrow size={14} />}
      </button>
      <DropdownRoot dropdownId={`${place}-head-${field.name}`} type="picker" onOpenChange={end}>
        <Dropdown.Trigger
          render={
            <LightIconButton size="sm" emphasis="subtle" data-test data-tested={isLookedFor || undefined} aria-label={t`Filter by ${fieldLabel}`}>
              <IconFilter />
            </LightIconButton>
          }
        />
        <DropdownContent align="start" sideOffset={0} width={GenericDropdownContentWidth.ExtraLarge}>
          <TestMenu kind={kind} field={field} where={tests[at]} onChange={(next) => change(at < 0 ? tests.length : at, next)} />
        </DropdownContent>
      </DropdownRoot>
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
