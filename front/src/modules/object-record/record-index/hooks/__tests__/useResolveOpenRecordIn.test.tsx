import { renderHook } from '@testing-library/react';
import { type Kind } from 'scope';
import { OpenRecordIn } from 'twenty-shared/types';

import { useResolveOpenRecordIn } from '@/object-record/record-index/hooks/useResolveOpenRecordIn';
import { fill } from '@/start/start';
import { Around } from '~/testing/Around';
import { KNOWN } from '~/testing/known';

const { SIDE_PANEL, RECORD_PAGE } = OpenRecordIn;

it.each([
  ['as somebody has chosen', undefined, 'page', RECORD_PAGE],
  ['as somebody has chosen', undefined, 'beside', SIDE_PANEL],
  ['as its kind has it, whatever they chose', 'page', 'beside', RECORD_PAGE],
  ['as its kind has it, whatever they chose', 'beside', 'page', SIDE_PANEL],
] as const)('opens a record %s', async (_, kind, me, where) => {
  const [company, ...others] = KNOWN.kinds;
  await fill({
    ...KNOWN,
    me: { ...KNOWN.me, opens: me },
    kinds: [{ ...company, opens: kind } as Kind, ...others],
  });
  const { result } = renderHook(() => useResolveOpenRecordIn('company'), {
    wrapper: Around,
  });

  expect(result.current).toBe(where);
});
