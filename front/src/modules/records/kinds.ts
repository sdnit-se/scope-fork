import { atom, useAtomValue } from 'jotai';
import { type Field, type Kind } from 'scope';

/** The kinds of record with their fields, as whoever is signed in may see them. `Start` fills it and keeps it true. */
export const kindsState = atom<Kind[]>([]);

export const kindOf = (kinds: Kind[], name: string | null | undefined) =>
  kinds.find((kind) => kind.name === name);

export const fieldOf = (
  kind: Kind | undefined,
  name: string,
): Field | undefined => kind?.fields.find((field) => field.name === name);

export const useKind = (name: string | null | undefined) =>
  kindOf(useAtomValue(kindsState), name);
