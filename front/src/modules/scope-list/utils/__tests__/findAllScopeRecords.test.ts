import { callScope } from '@/scope-list/utils/callScope';
import {
  findAllScopeRecords,
  MOST_ANSWERS_PER_LIST,
} from '@/scope-list/utils/findAllScopeRecords';

jest.mock('@/scope-list/utils/callScope', () => ({ callScope: jest.fn() }));

const pages = (count: number) => {
  let answered = 0;
  jest.mocked(callScope).mockReset();
  jest.mocked(callScope).mockImplementation(async () => {
    answered += 1;

    return {
      rows: [{ id: `row ${answered}` }],
      next: answered < count ? { id: `row ${answered}` } : null,
      withheld: [],
      asOf: '2026-12-12T00:00:00Z',
    };
  });
};

describe('findAllScopeRecords', () => {
  it('reads every page when it is given no ceiling, as a poll for changes is', async () => {
    pages(MOST_ANSWERS_PER_LIST + 2);
    const found = await findAllScopeRecords({ object: 'note' });
    expect(found.rows).toHaveLength(MOST_ANSWERS_PER_LIST + 2);
  });

  it('gives up past its ceiling', async () => {
    pages(MOST_ANSWERS_PER_LIST + 2);
    await expect(
      findAllScopeRecords({ object: 'note' }, undefined, MOST_ANSWERS_PER_LIST),
    ).rejects.toThrow();
    expect(callScope).toHaveBeenCalledTimes(MOST_ANSWERS_PER_LIST);
  });
});
