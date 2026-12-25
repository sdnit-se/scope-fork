import { useStore } from 'jotai';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { type Kind, type Linked, type Where } from 'scope';
import { Temporal } from 'temporal-polyfill';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { fieldOf } from '@/records/kinds';
import { useBegin } from '@/records/useBegin';
import { lookOf, type Values } from '@/records/values';
import { beginningOf } from '@/lists/groups';
import { testOf, testsIn } from '@/lists/tests';

/** What a new record has to have for these tests to let it through, as far as they say one thing. */
export const valuesFor = (kind: Kind, where: Where | undefined, me: Linked | undefined, zone = Temporal.Now.timeZoneId()): Values => {
  const values: Values = {};
  for (const one of testsIn(where)) {
    const test = testOf(one);
    const field = test && fieldOf(kind, test.field);
    if (!test || !field?.sets || !['is', 'has', 'from', 'to'].includes(test.asks)) continue;
    // An address, a number or a link is no such thing yet when only some letters of it were looked for.
    if (test.asks === 'has' && (field.type !== 'text' || lookOf(field).as !== undefined)) continue;
    const first = Array.isArray(test.value) ? test.value[0] : test.value;
    if (field.type === 'link') values[field.name] = first === 'me' ? me : { id: first, name: '' };
    else if (field.type === 'choices') values[field.name] = first === undefined ? undefined : [first];
    else if (field.type === 'money') values[field.name] = { amount: first, currency: 'SEK' };
    else if (field.type === 'time' && /^\d{4}-\d\d-\d\d$/.test(String(first))) values[field.name] = beginningOf(field, String(first), zone);
    else if (typeof first !== 'string' || !/^(now|today|hour|week|month|quarter|year|[+-])/.test(first) || field.type === 'text') values[field.name] = first;
  }
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
};

/** Begins a record that fits a list. */
export const useNew = () => {
  const begin = useBegin();
  const store = useStore();

  return useCallback(
    (kind: Kind, where?: Where, values: Values = {}) => {
      const member = store.get(currentWorkspaceMemberState.atom);
      const me = member ? { id: member.id, name: [member.name.firstName, member.name.lastName].join(' ').trim() } : undefined;
      return begin(kind.name, { ...valuesFor(kind, where, me, member?.timeZone && member.timeZone !== 'system' ? member.timeZone : undefined), ...values });
    },
    [begin, store],
  );
};
