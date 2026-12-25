import { plural, t } from '@lingui/core/macro';
import { useAtomValue, useStore } from 'jotai';
import { useEffect, useState } from 'react';
import { type Kind, scope, sentence } from 'scope';
import { AppPath } from 'twenty-shared/types';

import { RecordChip } from '@/object-record/components/RecordChip';
import { fieldOf } from '@/records/kinds';
import { useRows } from '@/records/seen';
import { Picker } from '@/records/Picker';
import { Shown } from '@/records/Shown';
import { useSorry } from '@/records/useSave';
import { askedFor, isEmpty, partsOf, type Row } from '@/records/values';
import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { FieldIcon } from '@/lists/Fields';
import { Beside, Label, Pair } from '@/lists/many/Beside';
import { listHere, targetState, useTargetHere } from '@/lists/many/target';
import { picksIn } from '@/lists/useList';
import { useSay } from '@/lists/useSay';
import { shownFields } from '@/lists/view';
import { word } from '~/areas/word';
import { useNavigateApp } from '~/hooks/useNavigateApp';

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Makes one record of several. Whoever does it chooses which one stays, and sees what comes of it before it happens. */
export const Merge = () => {
  const { target, kind } = useTargetHere();
  return target?.ids && kind ? <MergeOf key={target.ids.join()} kind={kind} ids={target.ids} /> : null;
};

const MergeOf = ({ kind, ids }: { kind: Kind; ids: string[] }) => {
  const store = useStore();
  const sorry = useSorry();
  const say = useSay();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();
  const goTo = useNavigateApp();
  const [stays, setStays] = useState(ids[0]);
  const [after, setAfter] = useState<{ row?: Row; why?: string }>({});
  const [isBusy, setIsBusy] = useState(false);
  const fields = shownFields(kind).filter(({ common, name, formula, links }) => !common && name !== 'merged_into' && links !== 'address' && !formula);
  const names = askedFor(kind, fields.map(({ name }) => name));
  const { rows } = useRows(kind.name, { fields: names, where: { field: 'id', is: ids } });
  const with_ = { kind: kind.name, into: stays, from: ids.filter((id) => id !== stays) };
  const asked = JSON.stringify([with_, rows]);

  // It is done and read, and nothing of it is kept.
  useEffect(() => {
    let isOver = false;
    scope
      .call([{ do: 'merge', with: with_ }, { do: 'find', with: { kind: kind.name, fields: names, where: { field: 'id', is: stays } } }], { preview: true })
      .then(({ answers }) => !isOver && setAfter({ row: answers[1].rows[0] }))
      .catch((error) => !isOver && setAfter({ why: sentence(error) }));
    return () => {
      isOver = true;
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);

  const merge = async () => {
    setIsBusy(true);
    try {
      const { id: call } = await scope.act('merge', with_);
      const here = store.get(listHere);
      if (here) store.set(picksIn(here.place), { all: false, ids: [] });
      closeSidePanelMenu();
      // The page may be one of theirs, and then it is the one that stayed that belongs there.
      const open = ids.find((id) => window.location.pathname.includes(id));
      if (!open) openRecordInSidePanel({ recordId: stays, objectNameSingular: kind.name });
      else if (open !== stays) goTo(AppPath.RecordShowPage, { objectNameSingular: kind.name, objectRecordId: stays });
      say(t`Merged`, () => scope.act('undo', { call }).catch((error) => sorry(error, kind.name)));
    } catch (error) {
      sorry(error, kind.name);
    }
    setIsBusy(false);
  };

  const parts = new Set(fields.flatMap((field) => partsOf(field).slice(1)));
  const before = rows?.find(({ id }) => id === stays);
  return (
    <Beside does={plural(ids.length, { one: 'Merge # record', other: 'Merge # records' })} isReady={after.row !== undefined && !isBusy} onDo={() => void merge()}>
      <Label>{t`Which one stays? The others go to the trash, and their addresses lead to it.`}</Label>
      {ids.map((id) => {
        const row = rows?.find((one) => one.id === id);
        return (
          <label key={id} style={{ alignItems: 'center', cursor: 'pointer', display: 'flex', gap: 8, height: 32 }}>
            <input type="radio" name="stays" checked={id === stays} onChange={() => setStays(id)} />
            {row && <RecordChip objectNameSingular={kind.name} record={{ ...row, __typename: kind.name }} forceDisableClick />}
          </label>
        );
      })}
      <Label>{t`What it will be`}</Label>
      {after.why && <div role="alert" style={{ color: 'var(--t-color-red)' }}>{after.why}</div>}
      {after.row &&
        fields
          .filter((field) => !parts.has(field.name) && !isEmpty(field, after.row))
          .map((field) => (
            <Pair key={field.name}>
              <span>
                <FieldIcon field={field} size={14} />
                {word(field.words)}
              </span>
              <div data-new={partsOf(field).some((name) => !same(after.row?.[name], before?.[name])) ? '' : undefined}>
                <Shown field={field} row={after.row} lines={1} still />
              </div>
            </Pair>
          ))}
    </Beside>
  );
};

/** Finds the record that this one is the same as, those that seem to be so first. */
export const MergeWith = () => {
  const store = useStore();
  const { target, kind } = useTargetHere();
  const own = target?.ids?.[0];
  const [likely, setLikely] = useState<{ id: string; name: string; why: string[] }[]>([]);
  useEffect(() => {
    if (!own || !kind) return;
    scope
      .act('alike', { kind: kind.name, id: own })
      .then(({ answer }) => setLikely(answer.pairs.map(({ one, other, names, why }) => ({ id: one === own ? other : one, name: one === own ? names[1] : names[0], why }))))
      // Not every kind can be told alike, and then one looks for oneself.
      .catch(() => setLikely([]));
  }, [own, kind]);
  const open = useAtomValue(targetState);
  if (!own || !kind || !open) return null;
  const pick = (id: string) => store.set(targetState, { ...open, ids: [own, id], count: 2 });

  if ((open.ids?.length ?? 0) > 1) return <Merge />;
  return (
    <div style={{ padding: 12 }}>
      {likely.length > 0 && <Label>{t`Seem to be the same`}</Label>}
      {likely.map(({ id, name, why }) => (
        <button key={id} type="button" onClick={() => pick(id)} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', display: 'flex', font: 'inherit', gap: 8, padding: '6px 0' }}>
          <b>{name || t`Untitled`}</b>
          <span style={{ color: 'var(--t-font-color-tertiary)' }}>{why.map((one) => word(fieldOf(kind, one)?.words ?? one)).join(', ')}</span>
        </button>
      ))}
      <Picker stays kinds={[kind.name]} focusId={SIDE_PANEL_FOCUS_ID} without={[own]} onPick={(picked) => picked && pick(picked.id)} onLeave={() => undefined} />
    </div>
  );
};
