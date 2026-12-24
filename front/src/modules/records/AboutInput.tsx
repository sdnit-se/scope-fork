import { useAtomValue } from 'jotai';
import { useContext, useRef } from 'react';
import { type Linked, scope } from 'scope';
import { v4 } from 'uuid';

import { FieldInputEventContext } from '@/object-record/record-field/ui/contexts/FieldInputEventContext';
import { RecordFieldComponentInstanceContext } from '@/object-record/record-field/ui/states/contexts/RecordFieldComponentInstanceContext';
import { called, type Row } from '@/records/values';
import { kindOf, kindsState } from '@/records/kinds';
import { ABOUT } from '@/records/LinkInput';
import { type Picked, Picker } from '@/records/Picker';
import { useRows } from '@/records/seen';
import { making, useSorry } from '@/records/useSave';
import { LegacyDropdownContent } from '@/ui/layout/dropdown/components/LegacyDropdownContent';
import { useListenClickOutside } from '@/ui/utilities/pointer-event/hooks/useListenClickOutside';
import { useAvailableComponentInstanceIdOrThrow } from '@/ui/utilities/state/component-state/hooks/useAvailableComponentInstanceIdOrThrow';

/** Picks what a note or a task is about. Each link is a record of its own, made and taken off as it is picked. */
export const AboutInput = ({ row }: { row: Row | null | undefined }) => {
  const kinds = useAtomValue(kindsState);
  const { onCancel } = useContext(FieldInputEventContext);
  const id = useAvailableComponentInstanceIdOrThrow(
    RecordFieldComponentInstanceContext,
  );
  const box = useRef<HTMLDivElement>(null);
  const sorry = useSorry();
  const { rows = [] } = useRows(
    'about',
    row
      ? { fields: ['target'], where: { field: 'item', is: row.id } }
      : undefined,
  );
  const target = (link: Row) => link.target as Linked | null;

  useListenClickOutside({
    refs: [box],
    callback: (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      onCancel?.();
    },
    listenerId: `${id}-about`,
  });

  if (!row) return null;
  const link = (one: Picked) =>
    making({
      kind: 'about',
      id: v4(),
      values: { item: row.id, target: one.id },
    });

  return (
    <LegacyDropdownContent ref={box}>
      <Picker
        many
        kinds={kinds.filter(({ name }) => ABOUT.has(name)).map((of) => of.name)}
        focusId={id}
        picked={rows.flatMap((link) => target(link) ?? [])}
        onLeave={() => onCancel?.()}
        onPick={(one) => {
          if (one === null) return;
          const there = rows.find((link) => target(link)?.id === one.id);
          void scope
            .change([
              there ? { kind: 'about', id: there.id, trash: true } : link(one),
            ])
            .catch(sorry);
        }}
        onMake={(of, name) => {
          const kind = kindOf(kinds, of);
          if (kind === undefined) return;
          const made = { id: v4(), kind: of, name };
          void scope
            .change([
              making({ kind: of, id: made.id, values: called(kind, name) }),
              link(made),
            ])
            .catch((error) => sorry(error, of));
        }}
      />
    </LegacyDropdownContent>
  );
};
