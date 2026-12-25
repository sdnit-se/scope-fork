import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { useAtomValue } from 'jotai';
import { useState } from 'react';
import { type Id, scope, sentence } from 'scope';
import { useToast } from 'twenty-ui/components/feedback';

import { Beside } from '@/lists/many/Beside';
import { partsOf } from '@/lists/many/parts';
import { targetState } from '@/lists/many/target';
import { oncePressed } from '@/records/oncePressed';
import { Picker, type Picked } from '@/records/Picker';
import { useMake } from '@/records/useMake';
import { SIDE_PANEL_FOCUS_ID } from '@/side-panel/constants/SidePanelFocusId';
import { useSidePanelMenu } from '@/side-panel/hooks/useSidePanelMenu';

/** Beside the people that are picked, or all that a list of people shows: the mailing list that they are put on. */
export default function AddToList() {
  const { t } = useLingui();
  const target = useAtomValue(targetState);
  const make = useMake();
  const { enqueueToast } = useToast();
  const { closeSidePanelMenu } = useSidePanelMenu();
  const [list, setList] = useState<Picked>();
  const [made, setMade] = useState<Id>();
  const [busy, setBusy] = useState(false);

  const add = async () => {
    if (!list || !target) return;
    setBusy(true);
    try {
      let count = 0;
      for (const where of await partsOf(target)) {
        const { answer } = await scope.act('list.add', { list: list.id, where });
        count += answer.touched;
      }
      enqueueToast({
        status: 'success',
        children: plural(count, {
          0: 'All of them were on the list already.',
          one: 'Put # person on the list.',
          other: 'Put # people on the list.',
        }),
      });
      closeSidePanelMenu();
    } catch (error) {
      enqueueToast({ status: 'error', children: sentence(error) });
      setBusy(false);
    }
  };
  const create = (kind: string, name: string) =>
    oncePressed(async () => {
      const id: Id = crypto.randomUUID();
      if (!(await make({ kind, id, values: { name } }))) return;
      setList({ id, kind, name });
      setMade(id);
    });

  return (
    <Beside
      does={t`Add to the list`}
      isReady={!busy && list !== undefined && target?.kind === 'person'}
      onDo={() => void add()}
    >
      <p>
        {target?.kind === 'person'
          ? plural(target.count, {
              one: '# person is picked.',
              other: '# people are picked.',
            })
          : t`Pick one or several people.`}
      </p>
      <Picker
        // It begins again when one has been made, which stands first then and is picked. Else it would still say that there is none.
        key={made}
        stays
        kinds={['list']}
        focusId={SIDE_PANEL_FOCUS_ID}
        picked={list ? [list] : []}
        onPick={(one) => setList(one ?? undefined)}
        onMake={(kind, words) => void create(kind, words)}
        onLeave={closeSidePanelMenu}
      />
    </Beside>
  );
}
