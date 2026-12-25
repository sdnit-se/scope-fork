import { plural, t } from '@lingui/core/macro';
import { useRef, useState } from 'react';
import { type Field } from 'scope';
import { IconRestore, IconTrash } from 'twenty-ui/icon';

import { TAKES_TYPED, takeTyped } from '@/records/form/takeTyped';
import { fieldOf } from '@/records/kinds';
import { Shown } from '@/records/Shown';
import { written } from '@/records/useSave';
import { emptied, isMade, isWritten, isWrittenApart, partsOf, type Row, type Values } from '@/records/values';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';
import { Edit } from '@/lists/Edit';
import { FieldIcon } from '@/lists/Fields';
import { Beside, Label, Pair } from '@/lists/many/Beside';
import { useTargetHere } from '@/lists/many/target';
import { useMany } from '@/lists/many/useMany';
import { shownFields } from '@/lists/view';
import { word } from '~/areas/word';

const isNothing = (value: unknown) => value === null || value === undefined || value === '';

/** Changes some fields on every record that was picked. Nothing happens to the fields that are left as they are. */
export const ChangeMany = () => {
  const { target, kind } = useTargetHere();
  const { set } = useMany();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const [values, showValues] = useState<Values>({});
  /** The same, for a press that comes with the end of a box, before they show. */
  const latest = useRef(values);
  const setValues = (next: Values) => {
    latest.current = next;
    showValues(next);
  };
  const [edited, setEdited] = useState<{ field: Field; element: HTMLElement }>();
  const [isBusy, setIsBusy] = useState(false);
  if (!target || !kind) return null;

  const row: Row = { id: 'many', ...values };
  // What no two records may share, and what goes with another field, is not set for many.
  const parts = new Set(kind.fields.flatMap((field) => partsOf(field).slice(1)));
  const fields = shownFields(kind).filter((field) => isWritten(kind, field) && !field.one && !field.common && field.type !== 'links' && !isWrittenApart(kind, field) && !parts.has(field.name));
  const count = target.count;

  return (
    <Beside
      does={plural(count, { one: 'Update # record', other: 'Update # records' })}
      isReady={(Object.keys(values).length > 0 || edited !== undefined) && !isBusy}
      how={TAKES_TYPED}
      onDo={async () => {
        setIsBusy(true);
        const isTaken = await takeTyped();
        if (isTaken && Object.keys(latest.current).length > 0 && (await set(target, written(latest.current)))) closeSidePanelMenu();
        setIsBusy(false);
      }}
    >
      <Label>{t`Fields that you leave as they are keep what each record has.`}</Label>
      {fields.map((field) => {
        const isSet = partsOf(field).some((name) => name in values);
        const isEmptied = isSet && partsOf(field).every((name) => isNothing(values[name]));
        return (
          <Pair key={field.name}>
            <span>
              <FieldIcon field={field} size={14} />
              {word(field.words)}
            </span>
            <div data-edits="" data-new={isSet ? '' : undefined} onClick={(event) => (field.type === 'flag' ? setValues({ ...latest.current, [field.name]: values[field.name] !== true }) : setEdited({ field, element: event.currentTarget }))}>
              {isEmptied ? t`Empty` : !isSet ? null : isMade(field) ? partsOf(field).flatMap((name) => values[name] ?? []).join(', ') : <Shown field={field} row={row} lines={1} still />}
            </div>
            {isSet ? (
              <button type="button" aria-label={t`Leave as it is`} onClick={() => setValues(Object.fromEntries(Object.entries(latest.current).filter(([name]) => !partsOf(field).includes(name))))}>
                <IconRestore size={14} />
              </button>
            ) : field.needed || isMade(field) ? (
              <i />
            ) : (
              <button type="button" aria-label={t`Empty it`} title={t`Empty it`} onClick={() => setValues({ ...latest.current, ...emptied(kind, field) })}>
                <IconTrash size={14} />
              </button>
            )}
          </Pair>
        );
      })}
      {edited && (
        <Edit
          key={edited.field.name}
          kind={kind}
          field={fieldOf(kind, edited.field.name) ?? edited.field}
          row={row}
          anchor={edited.element}
          onSave={(next, isChosen) => {
            // A box that somebody opens and leaves empty says nothing, or the field would be emptied on all of them. Whoever chooses nothing in it does.
            const isLeft = !isChosen && Object.entries(next).every(([name, value]) => isNothing(value) && !(name in latest.current));
            if (!isLeft) setValues({ ...latest.current, ...next });
          }}
          onDone={() => setEdited(undefined)}
        />
      )}
    </Beside>
  );
};
