import { useAtomValue } from 'jotai';
import { type Hit, type Kind, scope, useAnswer } from 'scope';
import { useDebounce } from 'use-debounce';

import { isInner, kindsState } from '@/records/kinds';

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
  const questionOf = (sought: string) =>
    JSON.stringify([sought, only, kinds.map(({ name }) => name)]);
  const question = questionOf(asked);
  const { answer, sorry } = useAnswer(
    async () => ({
      question,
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
    question,
  );

  const isOther = answer?.question !== questionOf(words.trim());

  return {
    // What was found before stands there while it looks, but nobody finds a customer among it when no answer comes.
    hits: sorry !== undefined && isOther ? [] : (answer?.hits ?? []),
    isLooking: sorry === undefined && isOther,
    sorry,
  };
};
