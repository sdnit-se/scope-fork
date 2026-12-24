import { t } from '@lingui/core/macro';
import { useStore } from 'jotai';
import { useCallback } from 'react';
import { Refused, scope, sentence } from 'scope';
import { AppPath } from 'twenty-shared/types';
import { getAppPath } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';

import { edit, seen } from '@/records/seen';
import { type Values } from '@/records/values';
import { NavigationButton } from '@/ui/input/components/NavigationButton';

export type Made = { kind: string; id: string; values?: Values };

/** A new record, as `change` takes it. The id is chosen here, so that a second try never makes a second record. */
export const making = ({ kind, id, values = {} }: Made) => ({
  kind,
  id,
  make: true,
  set: written(values),
});

/** A link is shown with its name and written as its id. */
const written = (values: Values): Values =>
  Object.fromEntries(
    Object.entries(values).map(([field, value]) => [
      field,
      typeof value === 'object' && value !== null && 'id' in value
        ? value.id
        : value,
    ]),
  );

/** Says why something was refused, with a way to the record that is in the way. */
export const useSorry = () => {
  const { enqueueToast } = useToast();

  return useCallback(
    (error: unknown, kind?: string) => {
      const { code, record } =
        error instanceof Refused
          ? error.refusal
          : { code: undefined, record: undefined };

      enqueueToast({
        status: 'error',
        children: sentence(error),
        action: code === 'taken' && record && kind !== undefined && (
          <NavigationButton
            to={getAppPath(AppPath.RecordShowPage, {
              objectNameSingular: kind,
              objectRecordId: record,
            })}
            variant="ghost"
            size="sm"
          >
            {t`View existing record`}
          </NavigationButton>
        ),
      });
    },
    [enqueueToast],
  );
};

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Saves fields of one record. They show at once, and go back with a sentence if they are refused or somebody else was
 * first. Records that they lead to and that are not there yet can be made in the same call. Gives back whether all that was
 * saved.
 */
export const useSave = () => {
  const store = useStore();
  const sorry = useSorry();

  return useCallback(
    async (
      kind: string,
      id: string,
      values: Values,
      ...made: Made[]
    ): Promise<boolean> => {
      const before = seen(store, id) ?? { id };
      const next = Object.fromEntries(
        Object.entries(values).filter(
          ([field, value]) =>
            !same(written({ x: value }).x, written({ x: before[field] }).x),
        ),
      );
      if (Object.keys(next).length === 0) return true;

      try {
        await edit(store, kind, id, next, (from) =>
          scope.call([
            {
              do: 'change',
              with: {
                changes: [
                  ...made.map(making),
                  { kind, id, set: written(next), from: written(from) },
                ],
              },
            },
          ]),
        );

        return true;
      } catch (error) {
        sorry(error, kind);

        return false;
      }
    },
    [store, sorry],
  );
};
