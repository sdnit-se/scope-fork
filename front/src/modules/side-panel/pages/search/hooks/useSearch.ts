import { useAtomValue } from 'jotai';
import { type Hit, type Kind, scope, useAnswer } from 'scope';
import { useDebounce } from 'use-debounce';

import { kindsState } from '@/records/kinds';
import { isInner } from '@/start/kinds';

/** Whose latest records show before anybody has typed. */
const USUAL = ['person', 'company', 'deal', 'note', 'task'];

const latest = async (kinds: Kind[]): Promise<Hit[]> => {
  const { answers } = await scope.call(
    kinds.map(({ name, label }) => ({
      do: 'find',
      with: { kind: name, fields: [label], order: ['-changed_at'], limit: 5 },
    })),
  );

  return kinds.flatMap(({ name, label }, at) =>
    answers[at].rows.map((row: Record<string, string | null>) => ({
      id: row.id,
      kind: name,
      name: row[label] ?? '',
    })),
  );
};

/** Records of every kind that people have lists of, or of one, by the beginnings of words. Nothing is asked until it is wanted. */
export const useSearch = (
  words: string,
  only?: string | null,
  isWanted = true,
) => {
  const [asked] = useDebounce(words.trim(), 150);
  const kinds = useAtomValue(kindsState).filter(
    ({ name }) => isWanted && !isInner(name) && (!only || name === only),
  );
  const { answer, sorry } = useAnswer(
    async () => ({
      asked,
      rests: [] as string[],
      hits:
        kinds.length === 0
          ? []
          : asked === ''
            ? await latest(
                only
                  ? kinds
                  : USUAL.flatMap((name) =>
                      kinds.filter((kind) => kind.name === name),
                    ),
              )
            : (
                await scope.act('search', {
                  words: asked,
                  kinds: kinds.map(({ name }) => name),
                  limit: 30,
                })
              ).answer.hits,
    }),
    JSON.stringify([asked, only, kinds.map(({ name }) => name)]),
  );

  return {
    hits: answer?.hits ?? [],
    isLooking: sorry === undefined && answer?.asked !== words.trim(),
    sorry,
  };
};
