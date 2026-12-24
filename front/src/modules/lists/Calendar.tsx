import { styled } from '@linaria/react';
import { t } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useStore } from 'jotai';
import { useState } from 'react';
import { Temporal } from 'temporal-polyfill';
import { IconChevronLeft, IconChevronRight, IconPlus } from 'twenty-ui/icon';
import { Button } from 'twenty-ui/primitives/input';
import { themeCssVariables } from 'twenty-ui/theme';

import { RecordChip } from '@/object-record/components/RecordChip';
import { fieldOf } from '@/records/kinds';
import { seen, useRows } from '@/records/seen';
import { useSave } from '@/records/useSave';
import { type Row } from '@/records/values';
import { useUserTimezone } from '@/ui/input/components/internal/date/hooks/useUserTimezone';
import { useList } from '@/lists/useList';
import { useNew } from '@/lists/useNew';
import { both, columnsOf } from '@/lists/view';

const Whole = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  margin-left: ${themeCssVariables.spacing[2]};

  & > header {
    align-items: center;
    display: flex;
    gap: ${themeCssVariables.spacing[1]};
    height: 40px;
  }

  & > header > b {
    font-weight: ${themeCssVariables.font.weight.medium};
    margin-right: auto;
    text-transform: capitalize;
  }
`;

const Days = styled.div`
  border-left: 1px solid ${themeCssVariables.border.color.light};
  border-top: 1px solid ${themeCssVariables.border.color.light};
  display: grid;
  flex: 1;
  min-height: 0;
  overflow: auto;

  & > div {
    border-bottom: 1px solid ${themeCssVariables.border.color.light};
    border-right: 1px solid ${themeCssVariables.border.color.light};
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 100px;
    min-width: 0;
    overflow: hidden auto;
    padding: ${themeCssVariables.spacing[1]};
  }

  & > div[data-over] {
    background: ${themeCssVariables.accent.quaternary};
  }

  & > div > header {
    align-items: center;
    color: ${themeCssVariables.font.color.tertiary};
    display: flex;
    font-size: ${themeCssVariables.font.size.sm};
    height: 20px;
    justify-content: space-between;
  }

  & > div > header > button {
    background: none;
    border: none;
    color: inherit;
    cursor: pointer;
    display: flex;
    opacity: 0;
    padding: 0;
  }

  & > div:hover > header > button {
    opacity: 1;
  }

  & > div[data-today] > header > span {
    background: ${themeCssVariables.color.blue};
    border-radius: 10px;
    color: white;
    min-width: 20px;
    text-align: center;
  }

  & > div[data-other] > header {
    opacity: 0.5;
  }
`;

/** Records by a date of theirs. One that is dragged to another day gets that date, and keeps its time of day. */
export const Calendar = () => {
  const { i18n } = useLingui();
  const store = useStore();
  const save = useSave();
  const makeNew = useNew();
  const { kind, view, where, trashed } = useList();
  const { userTimezone } = useUserTimezone();
  const today = Temporal.Now.plainDateISO(userTimezone);
  const [at, setAt] = useState(today);
  const [dragged, setDragged] = useState<string>();
  const [over, setOver] = useState<string>();

  const per = view.groups?.per ?? 'month';
  const by = view.groups ? fieldOf(kind, view.groups.by) : undefined;
  const start = per === 'day' ? at : per === 'week' ? at.subtract({ days: at.dayOfWeek - 1 }) : at.with({ day: 1 }).subtract({ days: at.with({ day: 1 }).dayOfWeek - 1 });
  const lastOfMonth = at.with({ day: at.daysInMonth });
  const end = per === 'day' ? at.add({ days: 1 }) : per === 'week' ? start.add({ days: 7 }) : lastOfMonth.add({ days: 8 - lastOfMonth.dayOfWeek });
  const days = Array.from({ length: start.until(end).days }, (_, n) => start.add({ days: n }));
  const name = by?.name ?? '';

  const { rows } = useRows(
    kind.name,
    by && { fields: [name, ...columnsOf(kind, view).map(({ field }) => field.name)], where: both(where, { field: name, from: start.toString(), before: end.toString() }), order: [name], trashed, limit: 2000 },
  );
  const dayOf = (row: Row) => {
    const value = String(row[name] ?? '');
    return by?.type === 'date' ? value : value && Temporal.Instant.from(value).toZonedDateTimeISO(userTimezone).toPlainDate().toString();
  };
  const onDay = (day: string) => (rows ?? []).filter((row) => dayOf(row) === day);
  const move = (day: Temporal.PlainDate) => {
    const row = dragged && seen(store, dragged);
    setDragged(undefined);
    setOver(undefined);
    if (!row || !by?.sets) return;
    const time = by.type === 'time' ? Temporal.Instant.from(String(row[name])).toZonedDateTimeISO(userTimezone).with({ day: day.day, month: day.month, year: day.year }).toInstant().toString() : day.toString();
    void save(kind.name, row.id, { [name]: time });
  };
  const said = (options: Intl.DateTimeFormatOptions, day: Temporal.PlainDate) => new Intl.DateTimeFormat(i18n.locale, { ...options, timeZone: 'UTC' }).format(new Date(`${day.toString()}T00:00:00Z`));
  const turn = (way: 1 | -1) => setAt(at.add({ [per === 'day' ? 'days' : per === 'week' ? 'weeks' : 'months']: way }));

  if (!by) return null;
  return (
    <Whole>
      <header>
        <b>{per === 'day' ? said({ day: 'numeric', month: 'long', year: 'numeric' }, at) : said({ month: 'long', year: 'numeric' }, at)}</b>
        <Button size="sm" variant="ghost" aria-label={t`Previous`} onClick={() => turn(-1)}><IconChevronLeft size={16} /></Button>
        <Button size="sm" variant="ghost" onClick={() => setAt(today)}>{t`Today`}</Button>
        <Button size="sm" variant="ghost" aria-label={t`Next`} onClick={() => turn(1)}><IconChevronRight size={16} /></Button>
      </header>
      <Days style={{ gridAutoRows: per === 'month' ? 'minmax(100px, 1fr)' : '1fr', gridTemplateColumns: `repeat(${per === 'day' ? 1 : 7}, minmax(0, 1fr))` }}>
        {days.map((day, n) => {
          const key = day.toString();
          return (
            <div
              key={key}
              data-day={key}
              data-today={day.equals(today) || undefined}
              data-other={(per === 'month' && day.month !== at.month) || undefined}
              data-over={over === key || undefined}
              onDragOver={(event) => {
                if (!dragged) return;
                event.preventDefault();
                setOver(key);
              }}
              onDrop={() => move(day)}
            >
              <header>
                <span>{n < 7 && per !== 'day' ? said({ weekday: 'short', day: 'numeric' }, day) : day.day}</span>
                {kind.may.includes('make') && by.sets && (
                  <button type="button" aria-label={t`New`} onClick={() => void makeNew(kind, view.ask.where, { [name]: by.type === 'time' ? day.toZonedDateTime({ timeZone: userTimezone, plainTime: '09:00' }).toInstant().toString() : key })}>
                    <IconPlus size={14} />
                  </button>
                )}
              </header>
              {onDay(key).map((row) => (
                <div key={row.id} draggable={by.sets && kind.may.includes('change') && !trashed} onDragStart={() => setDragged(row.id)} onDragEnd={() => { setDragged(undefined); setOver(undefined); }}>
                  <RecordChip objectNameSingular={kind.name} record={{ ...row, __typename: kind.name }} size="sm" triggerEvent="CLICK" />
                </div>
              ))}
            </div>
          );
        })}
      </Days>
    </Whole>
  );
};
