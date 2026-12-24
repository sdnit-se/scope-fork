import { type Choice, type Kinds, type Row, scope, useAnswer } from 'scope';

import { many } from '@/start/kinds';

const KIND = [
  'name',
  'words',
  'single',
  'icon',
  'description',
  'opens',
  'label',
] as const;
const FIELD = [
  'kind',
  'name',
  'words',
  'icon',
  'description',
  'type',
  'links',
  'choices',
  'goes_by',
  'shown',
  'reads',
  'one',
  'program',
  'searched',
] as const;

/** `off` says that it lies in the trash, where it keeps what is in it. */
export type KindRow = Row<'kind', (typeof KIND)[number]> & { off: boolean };
export type FieldRow = Omit<
  Row<'field', (typeof FIELD)[number]>,
  'choices' | 'shown'
> & {
  choices: Choice[] | null;
  shown: Record<string, unknown> | null;
  off: boolean;
};
export type Shape = { kinds: KindRow[]; fields: FieldRow[] };

/** All kinds and fields as whoever shapes them sees them, those that are switched off too. */
export const useShape = () =>
  useAnswer(async () => {
    const parts = (['kind', 'field'] as const).flatMap((kind) =>
      [false, true].map((trashed) => ({
        do: 'find' as const,
        with: {
          kind,
          fields: [...(kind === 'kind' ? KIND : FIELD)],
          order: ['made_at', 'id'],
          limit: 2000,
          trashed,
        },
      })),
    );
    const { answers } = await scope.call(parts);
    const [kinds, fields] = [0, 2].map((at) => [
      ...answers[at].rows.map((row: object) => ({ ...row, off: false })),
      ...answers[at + 1].rows.map((row: object) => ({ ...row, off: true })),
    ]);
    return { kinds, fields, rests: ['kind', 'field'] } as Shape & {
      rests: string[];
    };
  }, 'shape').answer;

/** The kind that an address speaks of, as `/settings/objects/companies` does. */
export const kindAt = (shape: Shape | undefined, address = '') =>
  shape?.kinds.find(({ name }) => many(name ?? '') === address);

/** What a company has added itself begins so, and only that can be erased. */
export const isOwn = (name: string | null) => name?.startsWith('c_') === true;

/** A permanent name made of the words, which no other has. */
export const nameOf = (words: string, taken: (string | null)[]) => {
  const plain = words
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  const name = `c_${plain || 'x'}`;
  for (let n = 1; ; n++) {
    const one = n === 1 ? name : `${name}_${n}`;
    if (!taken.includes(one)) return one;
  }
};

/** How many records there are of each kind. */
export const useCounts = (kinds: string[]) =>
  useAnswer(
    async () => {
      const { answers } = await scope.call(
        kinds.map((kind) => ({ do: 'total', with: { kind } })),
      );
      return {
        counts: Object.fromEntries(
          kinds.map((kind, at) => [kind, answers[at].groups[0]?.count ?? 0]),
        ) as Record<string, number>,
        rests: kinds,
      };
    },
    kinds.join(' '),
  ).answer?.counts;

/** What rests on each field of a kind. */
export const useUses = (kind: string) =>
  useAnswer(async () => {
    const { answer } = await scope.act('uses', { kind });
    return { ...answer, rests: [kind, 'field', 'view', 'page', 'dashboard'] };
  }, kind).answer;

export type AnyKind = keyof Kinds & string;
