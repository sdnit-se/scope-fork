import { useStore } from 'jotai';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { type Kind, type Linked, type Where } from 'scope';
import { Temporal } from 'temporal-polyfill';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { fieldOf } from '@/records/kinds';
import { useBegin } from '@/records/useBegin';
import { type Values } from '@/records/values';
import { beginningOf } from '@/lists/groups';
import { testOf, testsIn } from '@/lists/tests';

/**
 * What a new record gets from the tests of a list: only what one of them says it is. Several choices, an amount from which it counts, or some
 * letters of a name do not say what a new one should have, and what is guessed here would stand in the sums.
 */
export const valuesFor = (kind: Kind, where: Where | undefined, me: Linked | undefined, zone = Temporal.Now.timeZoneId()): Values => {
  const values: Values = {};
  // A column of a board stands beside the tests of its view, which are several together themselves.
  for (const one of testsIn(where).flatMap(testsIn)) {
    const test = testOf(one);
    const field = test && fieldOf(kind, test.field);
    const [first, ...others] = [test?.value].flat();
    if (test?.asks !== 'is' || !field?.sets || first === undefined || others.length > 0) continue;
    if (field.type === 'link') {
      if (first !== 'me') values[field.name] = { id: first, name: '' };
      else if (me) values[field.name] = me;
    } else if (field.type === 'choices') values[field.name] = [first];
    else if (field.type === 'money') values[field.name] = { amount: first, currency: 'SEK' };
    else if (field.type !== 'date' && field.type !== 'time') values[field.name] = first;
    else if (/^\d{4}-\d\d-\d\d$/.test(String(first))) values[field.name] = beginningOf(field, String(first), zone);
  }
  return values;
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
