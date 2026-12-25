import { atom, useAtomValue } from 'jotai';
import pluralize from 'pluralize';
import { type Field, type Kind } from 'scope';

/** The kinds of record with their fields, as whoever is signed in may see them. `Start` fills it and keeps it true. */
export const kindsState = atom<Kind[]>([]);

export const kindOf = (kinds: Kind[], name: string | null | undefined) =>
  kinds.find((kind) => kind.name === name);

export const fieldOf = (
  kind: Kind | undefined,
  name: string,
): Field | undefined => kind?.fields.find((field) => field.name === name);

/** Whether somebody may make one by hand. What has to hold something that only Scope writes, such as when a mailing goes, begins elsewhere. */
export const mayBegin = (kind: Kind | null | undefined) =>
  kind?.may.includes('make') === true &&
  !kind.fields.some(({ needed, sets }) => needed && !sets);

export const useKind = (name: string | null | undefined) =>
  kindOf(useAtomValue(kindsState), name);

/** Kinds that hold Scope itself together. Nobody has a list of them. */
export const INNER = new Set(
  'kind field role rights member holds pass setting about hold entry view page mark listed file letter connection label sorted sealed address consent brand design draft section picture mailed report'.split(
    ' ',
  ),
);

export const isInner = (kind: string) => INNER.has(kind);

/** What a kind is called in the address of its list: `/objects/companies`. */
export const many = (kind: string) => pluralize(kind);

/** Where the page of a record is. A colleague has none. */
export const pageOf = (kind: string, id: string | undefined) =>
  kind === 'member' || !id ? '' : `/object/${kind}/${id}`;
