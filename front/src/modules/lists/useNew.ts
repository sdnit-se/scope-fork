import { useStore } from 'jotai';
import { useCallback } from 'react';
import { type Kind, type Linked, type Where } from 'scope';
import { v4 } from 'uuid';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { fieldOf } from '@/records/kinds';
import { useMake } from '@/records/useMake';
import { type Values } from '@/records/values';
import { useOpenRecordInSidePanel } from '@/side-panel/hooks/useOpenRecordInSidePanel';
import { testOf, testsIn } from '@/lists/tests';

/** What a new record has to have for these tests to let it through, as far as they say one thing. */
export const valuesFor = (kind: Kind, where: Where | undefined, me: Linked | undefined): Values => {
  const values: Values = {};
  for (const one of testsIn(where)) {
    const test = testOf(one);
    const field = test && fieldOf(kind, test.field);
    if (!test || !field?.sets || !['is', 'has', 'from', 'to'].includes(test.asks)) continue;
    const first = Array.isArray(test.value) ? test.value[0] : test.value;
    if (field.type === 'link') values[field.name] = first === 'me' ? me : { id: first, name: '' };
    else if (field.type === 'choices') values[field.name] = first === undefined ? undefined : [first];
    else if (field.type === 'money') values[field.name] = { amount: first, currency: 'SEK' };
    else if (typeof first !== 'string' || !/^(now|today|hour|week|month|quarter|year|[+-])/.test(first) || field.type === 'text') values[field.name] = first;
  }
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
};

/** What nearly everybody would fill in: that it is theirs, and for a deal the first stage and the first kind. */
const usual = (kind: Kind, me: Linked | undefined): Values => ({
  ...(me && fieldOf(kind, 'owner')?.links === 'member' && { owner: me }),
  ...(kind.name === 'deal' &&
    Object.fromEntries(['sort', 'stage'].map((name) => [name, fieldOf(kind, name)?.choices?.find(({ retired }) => !retired)?.is]).filter(([, value]) => value))),
});

/** Makes a record that fits a list and opens it beside it. */
export const useNew = () => {
  const make = useMake();
  const store = useStore();
  const { openRecordInSidePanel } = useOpenRecordInSidePanel();

  return useCallback(
    async (kind: Kind, where?: Where, values: Values = {}) => {
      const member = store.get(currentWorkspaceMemberState.atom);
      const me = member ? { id: member.id, name: [member.name.firstName, member.name.lastName].join(' ').trim() } : undefined;
      const id = v4();
      if (await make({ kind: kind.name, id, values: { ...usual(kind, me), ...valuesFor(kind, where, me), ...values } })) {
        openRecordInSidePanel({ recordId: id, objectNameSingular: kind.name, isNewRecord: true });
      }
      return id;
    },
    [make, openRecordInSidePanel, store],
  );
};
