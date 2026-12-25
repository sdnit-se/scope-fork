import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useStore } from 'jotai';
import { useState } from 'react';
import { moves, scope, whenFree } from 'scope';
import { Temporal } from 'temporal-polyfill';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconChevronLeft, IconChevronRight, IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { fieldOf, mayBegin } from '@/records/kinds';
import { seen, useRows } from '@/records/seen';
import { doneState, useSorry } from '@/records/useSave';
import { aheadOf, askedFor, type Row } from '@/records/values';
import { DatePicker } from '@/ui/input/components/internal/date/components/DatePicker';
import { TimeZoneAbbreviation } from '@/ui/input/components/internal/date/components/TimeZoneAbbreviation';
import { TypedLine } from '@/ui/input/components/internal/date/components/TypedLine';
import { useTypedDates } from '@/ui/input/components/internal/date/hooks/useTypedDates';
import { useUserTimezone } from '@/ui/input/components/internal/date/hooks/useUserTimezone';
import { Select } from '@/ui/input/components/Select';
import { SelectControl } from '@/ui/input/components/SelectControl';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { useCloseDropdown } from '@/ui/layout/dropdown/hooks/useCloseDropdown';
import { Card, useCards } from '@/lists/Card';
import { beginningOf } from '@/lists/groups';
import { useList, usePicks } from '@/lists/useList';
import { useNew } from '@/lists/useNew';
import { useSay } from '@/lists/useSay';
import { useTakeBack } from '@/lists/useTakeBack';
import { both } from '@/lists/view';
import { PageFocusId } from '@/types/PageFocusId';
import { useHotkeysOnFocusedElement } from '@/ui/utilities/hotkey/hooks/useHotkeysOnFocusedElement';

/** Cards that show on a day until somebody asks for the others. */
const FEW = 5;

const Whole = styled.div`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[2]};
  height: 100%;
  overflow: auto;
  padding: ${themeCssVariables.spacing[2]};
  padding-left: ${themeCssVariables.spacing[3]};

  & > header {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[1]};
    height: 24px;
    left: 0;
    position: sticky;
  }
`;

const Days = styled.div`
  display: grid;
  flex: 1 0 auto;

  & > span {
    color: ${themeCssVariables.font.color.light};
    font-size: ${themeCssVariables.font.size.sm};
    height: 24px;
    padding: 0 ${themeCssVariables.spacing[1]};
    text-align: right;
  }

  & > div {
    border: 0 solid ${themeCssVariables.border.color.light};
    border-bottom-width: 1px;
    border-right-width: 1px;
    box-sizing: border-box;
    min-height: 122px;
    min-width: 0;
    padding: ${themeCssVariables.spacing[1]};
  }

  & > div[data-off] {
    background: ${themeCssVariables.background.secondary};
  }

  & > div[data-over] {
    background: ${themeCssVariables.background.transparent.light};
  }

  & > div > header {
    align-items: center;
    display: flex;
    font-size: ${themeCssVariables.font.size.sm};
    height: 24px;
  }

  & > div > header > button {
    opacity: 0;
  }

  & > div:hover > header > button,
  & > div > header > button:focus-visible {
    opacity: 1;
  }

  & > div > header > b {
    border-radius: 4px;
    font-weight: normal;
    margin-left: auto;
    text-align: center;
    width: 20px;
  }

  & > div[data-other] > header > b {
    color: ${themeCssVariables.font.color.light};
  }

  & > div[data-today] > header > b {
    background: ${themeCssVariables.color.blue};
    color: ${themeCssVariables.font.color.inverted};
    font-weight: ${themeCssVariables.font.weight.medium};
  }
`;

/** Records by a date of theirs. One that is dragged to another day gets that date, and keeps its time of day. */
export const Calendar = () => {
  const { i18n } = useLingui();
  const store = useStore();
  const sorry = useSorry();
  const say = useSay();
  const makeNew = useNew();
  const { place, kind, view, where, trashed, set } = useList();
  const takeBack = useTakeBack(kind.name, `${place}:${view.id}`);
  const picks = usePicks(place);
  const { card, ears, editor } = useCards();
  const { closeDropdown } = useCloseDropdown();
  const { userTimezone: zone } = useUserTimezone();
  const today = Temporal.Now.plainDateISO(zone);
  const [at, setAt] = useState(today);
  /** What somebody types to go to a day. */
  const [typed, setTyped] = useState<string>();
  const [dragged, setDragged] = useState<string[]>();
  const [over, setOver] = useState<string>();
  const [whole, setWhole] = useState<string>();
  /** Cards that have been dropped on a day, until the next answer has them there. */
  const [moved, setMoved] = useState<{ ids: string[]; to: string; since: unknown }>();

  useHotkeysOnFocusedElement({ keys: ['ctrl+z', 'meta+z'], callback: ({ repeat }) => void (repeat || takeBack()), focusId: PageFocusId.RecordIndex, dependencies: [takeBack], options: { enableOnFormTags: false, enableOnContentEditable: false } });

  const { groups } = view;
  const per = groups?.per === 'day' || groups?.per === 'week' ? groups.per : 'month';
  const by = groups ? fieldOf(kind, groups.by) : undefined;
  const { readDay, writeDay } = useTypedDates(aheadOf(by));
  const isTime = by?.type === 'time';
  const [first, last] = per === 'month' ? [at.with({ day: 1 }), at.with({ day: at.daysInMonth })] : [at, at];
  const start = per === 'day' ? at : first.subtract({ days: first.dayOfWeek - 1 });
  const end = per === 'day' ? at.add({ days: 1 }) : last.add({ days: 8 - last.dayOfWeek });
  const days = Array.from({ length: start.until(end).days }, (_, n) => start.add({ days: n }));
  const name = by?.name ?? '';

  /** When a day begins where the reader is, or the hour of it that something had on another day. */
  const beginning = (day: Temporal.PlainDate, was?: unknown) => beginningOf({ type: isTime ? 'time' : 'date' }, day.toString(), zone, was);
  const { rows } = useRows(
    kind.name,
    by && {
      fields: askedFor(kind, [name, 'trashed_at', ...card.columns.map(({ field }) => field.name)]),
      where: both(where, { field: name, from: beginning(start), before: beginning(end) }),
      order: [name],
      trashed,
      limit: 2000,
    },
  );
  const onDay = new Map<string, Row[]>();
  for (const row of rows ?? []) {
    const value = row[name];
    // Those by the date before stand there until the next answer comes.
    if (typeof value !== 'string') continue;
    const day =
      moved?.since === rows && moved?.ids.includes(row.id) ? moved.to : isTime ? Temporal.Instant.from(value).toZonedDateTimeISO(zone).toPlainDate().toString() : value;
    onDay.set(day, [...(onDay.get(day) ?? []), row]);
  }

  const said = (options: Intl.DateTimeFormatOptions, day: Temporal.PlainDate) => new Intl.DateTimeFormat(i18n.locale, { ...options, timeZone: 'UTC' }).format(new Date(`${day.toString()}T00:00:00Z`));
  const move = async (day: Temporal.PlainDate) => {
    const ids = dragged ?? [];
    setDragged(undefined);
    setOver(undefined);
    const changes = ids.flatMap((id) => {
      const was = seen(store, id)?.[name];
      const now = beginning(day, was);
      return was === now ? [] : [{ kind: kind.name, id, set: { [name]: now }, from: { [name]: was ?? null } }];
    });
    if (changes.length === 0) return;
    moves();
    setMoved({ ids, to: day.toString(), since: rows });
    try {
      const calls = [(await scope.change(changes)).id];
      store.set(doneState, (was) => [...was, calls]);
      const to = said({ day: 'numeric', month: 'long' }, day);
      say(t`Moved to ${to}`, () => takeBack(calls));
    } catch (error) {
      whenFree(() => setMoved(undefined));
      sorry(error, kind.name);
    }
  };

  const words =
    per === 'day'
      ? said({ dateStyle: 'full' }, at)
      : per === 'month'
        ? said({ month: 'long', year: 'numeric' }, at)
        : `${said({ day: 'numeric', month: 'short', ...(start.year !== end.year && { year: 'numeric' }) }, start)} – ${said({ day: 'numeric', month: 'short', year: 'numeric' }, end.subtract({ days: 1 }))}`;
  const turn = (way: 1 | -1) => {
    setAt(at.add({ [`${per}s`]: way }));
    setTyped(undefined);
  };
  const picker = `${place}-day`;

  if (!groups || !by) return null;
  const mayMove = by.sets && kind.may.includes('change') && !trashed;
  return (
    <Whole {...ears}>
      <header>
        <Select
          dropdownId={`${place}-per`}
          value={per}
          options={[
            { label: t`Day`, value: 'day' as const },
            { label: t`Week`, value: 'week' as const },
            { label: t`Month`, value: 'month' as const },
          ]}
          selectSizeVariant="small"
          dropdownWidth={120}
          onChange={(per) => set({ groups: { ...groups, per } })}
        />
        <DropdownRoot dropdownId={picker} type="panel">
          <Dropdown.Trigger render={<div />} nativeButton={false}>
            <SelectControl selectedOption={{ label: words, value: words }} selectSizeVariant="small" />
          </Dropdown.Trigger>
          <DropdownContent initialFocus={false} width="fit-content" align="start" aria-label={t`Select date`}>
            <TypedLine
              label={t`Date`}
              text={typed ?? writeDay(at)}
              opens="marked"
              isWrong={typed !== undefined && !readDay(typed)}
              onType={(typed) => {
                setTyped(typed);
                const day = readDay(typed);
                if (day) setAt(day);
              }}
            />
            <DatePicker
              instanceId={picker}
              plainDateString={at.toString()}
              onPick={(day) => {
                setAt(Temporal.PlainDate.from(day));
                setTyped(undefined);
                closeDropdown(picker);
              }}
            />
          </DropdownContent>
        </DropdownRoot>
        {isTime && <TimeZoneAbbreviation instant={Temporal.Now.instant()} />}
        <span style={{ marginLeft: 'auto' }} />
        <Button size="sm" variant="ghost" aria-label={t`Previous period`} startIcon={<IconChevronLeft />} onClick={() => turn(-1)} />
        <Button size="sm" variant="ghost" onClick={() => setAt(today)}>{t`Today`}</Button>
        <Button size="sm" variant="ghost" aria-label={t`Next period`} startIcon={<IconChevronRight />} onClick={() => turn(1)} />
      </header>
      <Days style={per === 'day' ? { gridTemplateRows: '24px 1fr' } : { gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gridTemplateRows: `24px repeat(${days.length / 7}, auto)`, minWidth: 1000 }}>
        {days.slice(0, 7).map((day) => (
          <span key={day.toString()}>{said({ weekday: 'short' }, day)}</span>
        ))}
        {days.map((day, n) => {
          const key = day.toString();
          const all = onDay.get(key) ?? [];
          const shown = whole === key || per === 'day' ? all : all.slice(0, FEW);
          const isOther = per === 'month' && day.month !== at.month;
          return (
            <div
              key={key}
              data-day={key}
              data-today={day.equals(today) || undefined}
              data-other={isOther || undefined}
              data-off={isOther || day.dayOfWeek > 5 || undefined}
              data-over={over === key || undefined}
              style={{ borderLeftWidth: n % 7 === 0 ? 1 : 0, borderTopWidth: n < 7 ? 1 : 0 }}
              onDragOver={(event) => {
                if (!dragged) return;
                event.preventDefault();
                setOver(key);
              }}
              onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node) && setOver(undefined)}
              onDrop={() => void move(day)}
            >
              <header>
                {mayBegin(kind) && by.sets && !trashed && <Button size="sm" variant="ghost" aria-label={t`Create record`} startIcon={<IconPlus />} onClick={() => void makeNew(kind, view.ask.where, { [name]: beginning(day) })} />}
                <b>{day.day}</b>
              </header>
              {shown.map(({ id }) => (
                <div
                  key={id}
                  data-card={id}
                  data-row={id}
                  draggable={mayMove}
                  style={{ opacity: dragged?.includes(id) ? 0.4 : 1, paddingBottom: 8 }}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', id);
                    // A picked card takes the others that are picked along.
                    setDragged(picks.has(id) && !picks.all ? picks.ids : [id]);
                  }}
                  onDragEnd={() => {
                    setDragged(undefined);
                    setOver(undefined);
                  }}
                >
                  <Card {...card} id={id} isPicked={picks.has(id)} />
                </div>
              ))}
              {all.length > shown.length && <Button size="sm" variant="ghost" onClick={() => setWhole(key)}>{t`${all.length - shown.length} more`}</Button>}
            </div>
          );
        })}
      </Days>
      {editor}
    </Whole>
  );
};
