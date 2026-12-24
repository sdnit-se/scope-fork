import { useAtomValue } from 'jotai';

import { kindOf, kindsState } from '@/records/kinds';
import { word } from '~/areas/word';

/** The fields of a kind to choose from, and those of what it links to, such as `company.sort`. */
export const useFields = (name: string) => {
  const kinds = useAtomValue(kindsState);
  const own = (kind: string) =>
    (kindOf(kinds, kind)?.fields ?? []).filter(
      ({ type }) => type !== 'data' && type !== 'secret',
    );

  return own(name).flatMap((field) => [
    { value: field.name, label: word(field.words), type: field.type },
    ...(field.type === 'link' && !field.common
      ? own(field.links ?? '')
          .filter(({ common, type }) => !common && type !== 'link')
          .map((one) => ({
            value: `${field.name}.${one.name}`,
            label: `${word(field.words)} · ${word(one.words)}`,
            type: one.type,
          }))
      : []),
  ]);
};
