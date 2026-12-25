import { useStore } from 'jotai';
import { useCallback } from 'react';
import { type Kind, type Linked } from 'scope';
import { v4 } from 'uuid';

import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useOpenForm } from '@/records/form/form';
import { keepTyped } from '@/records/keepTyped';
import { fieldOf, kindOf, kindsState } from '@/records/kinds';
import { oncePressed } from '@/records/oncePressed';
import { pageOf, pagesState } from '@/records/page/pages';
import { useMake } from '@/records/useMake';
import { useOpen } from '@/records/useOpen';
import { type Values } from '@/records/values';

/** What nearly everybody would fill in: that it is theirs, and for a deal the first kind and the first stage. */
const usual = (kind: Kind, me: Linked | undefined): Values => ({
  ...(me &&
    fieldOf(kind, 'owner')?.links === 'member' &&
    fieldOf(kind, 'owner')?.sets && { owner: me }),
  ...(kind.name === 'deal' &&
    Object.fromEntries(
      ['sort', 'stage'].flatMap((name) => {
        const first = fieldOf(kind, name)?.choices?.find(
          ({ retired }) => !retired,
        );

        return first ? [[name, first.is]] : [];
      }),
    )),
});

/**
 * Begins a new record: in the form that the company has for its kind, or where it cannot be without something that nobody has said yet, such
 * as the day of a piece of news. Else it is made at once and opens with its name to write. With `staysHere` it opens beside the page, which is how it goes on the page of another record.
 */
export const useBegin = () => {
  const store = useStore();
  const make = useMake();
  const open = useOpen();
  const openForm = useOpenForm();

  return useCallback(
    (kindName: string, given: Values = {}, staysHere = false) =>
      oncePressed(async () => {
        const kind = kindOf(store.get(kindsState), kindName);
        if (kind === undefined) return;
        const me = store.get(currentWorkspaceMemberState.atom);
        const values = {
          ...usual(
            kind,
            me
              ? {
                  id: me.id,
                  name: `${me.name.firstName} ${me.name.lastName}`.trim(),
                }
              : undefined,
          ),
          ...given,
        };
        const endTyped = keepTyped();
        const lacks = kind.fields.some(
          ({ name, needed, sets }) => needed && sets && values[name] == null,
        );
        if (lacks || pageOf(store.get(pagesState), 'form', kindName)) {
          openForm(kind, values, staysHere, given);

          return;
        }

        const id = v4();
        if (!(await make({ kind: kindName, id, values }))) return endTyped();
        const label = fieldOf(kind, kind.label);
        const isNamed =
          label === undefined ||
          [label.name, ...(label.reads ?? [])].some((part) => part in values);
        open(kindName, id, !isNamed, staysHere);
        // Its name is not open to write then, and nothing else is.
        if (isNamed) endTyped();
      }),
    [store, make, open, openForm],
  );
};
