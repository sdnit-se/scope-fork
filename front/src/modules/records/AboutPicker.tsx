import { useAtomValue, useStore } from 'jotai';
import { type Change, type Id, type Linked, scope } from 'scope';
import { v4 } from 'uuid';

import { kindOf, kindsState } from '@/records/kinds';
import { ABOUT } from '@/records/LinkInput';
import { Picker } from '@/records/Picker';
import { useRows } from '@/records/seen';
import { doneState, making, useSorry } from '@/records/useSave';
import { called } from '@/records/values';

type AboutPickerProps = {
  item: Id;
  focusId: string;
  typed?: string;
  onLeave: () => void;
};

/** Picks what a note or a task is about. Each link is a record of its own, made and taken off as it is picked. */
export const AboutPicker = ({
  item,
  focusId,
  typed,
  onLeave,
}: AboutPickerProps) => {
  const kinds = useAtomValue(kindsState);
  const store = useStore();
  const sorry = useSorry();
  const { rows = [] } = useRows('about', {
    fields: ['target'],
    where: { field: 'item', is: item },
    order: ['made_at'],
  });
  const links = rows.map(({ id, target }) => ({
    id,
    target: target as Linked | null,
  }));
  const link = (target: Id) =>
    making({ kind: 'about', id: v4(), values: { item, target } });
  const change = (changes: Change[], of?: string) =>
    void scope
      .change(changes)
      .then(({ id }) => store.set(doneState, (was) => [...was, [id]]))
      .catch((error) => sorry(error, of));

  return (
    <Picker
      many
      // A link adds something to a record, so it takes the right to change that one.
      kinds={kinds
        .filter(({ name, may }) => ABOUT.has(name) && may.includes('change'))
        .map(({ name }) => name)}
      focusId={focusId}
      typed={typed}
      picked={links.flatMap(({ target }) => target ?? [])}
      onLeave={onLeave}
      onPick={(one) => {
        if (one === null) return;
        const there = links.find(({ target }) => target?.id === one.id);
        change([
          there ? { kind: 'about', id: there.id, trash: true } : link(one.id),
        ]);
      }}
      onMake={(of, name) => {
        const kind = kindOf(kinds, of);
        const id = v4();
        if (kind === undefined) return;
        // The list would go on saying that there is none, and whoever pressed once more would have made two.
        onLeave();
        change(
          [making({ kind: of, id, values: called(kind, name) }), link(id)],
          of,
        );
      }}
    />
  );
};
