import { doNotTranslate } from 'twenty-shared/i18n';
import { isDefined } from 'twenty-shared/utils';

import { callScope } from '@/scope-list/utils/callScope';
import { type FindRecords, type FoundRecords } from '~/generated/scope';

const ROWS_PER_ANSWER = 2000;
export const MOST_ANSWERS_PER_LIST = 10;

export class ScopeListTooLargeError extends Error {}

export const findAllScopeRecords = async (
  input: Omit<FindRecords, 'after' | 'limit'>,
  signal?: AbortSignal,
  mostAnswers = Infinity,
  {
    firstLimit = ROWS_PER_ANSWER,
    onAnswer,
  }: {
    firstLimit?: number;
    onAnswer?: (rows: FoundRecords['rows'], isLast: boolean) => void;
  } = {},
): Promise<Pick<FoundRecords, 'rows' | 'asOf' | 'deleted'>> => {
  let answer: FoundRecords = await callScope(
    'records.find',
    { ...input, limit: firstLimit, after: null },
    signal,
  );
  const { asOf, deleted } = answer;
  const rows = [...answer.rows];
  let answers = firstLimit < ROWS_PER_ANSWER ? 0 : 1;
  onAnswer?.(answer.rows, !isDefined(answer.next));

  while (isDefined(answer.next)) {
    if (answers >= mostAnswers) {
      throw new ScopeListTooLargeError(
        doNotTranslate(
          `records.find needs more than ${mostAnswers} answers for this list`,
        ),
      );
    }

    answers += 1;
    answer = await callScope(
      'records.find',
      { ...input, limit: ROWS_PER_ANSWER, after: answer.next },
      signal,
    );
    rows.push(...answer.rows);
    onAnswer?.(answer.rows, !isDefined(answer.next));
  }

  return { rows, asOf, deleted };
};
