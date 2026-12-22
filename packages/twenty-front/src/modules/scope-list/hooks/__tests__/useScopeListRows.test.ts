import { act, renderHook, waitFor } from '@testing-library/react';

import { dispatchObjectRecordOperationBrowserEvent } from '@/browser-event/utils/dispatchObjectRecordOperationBrowserEvent';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { useScopeListRows } from '@/scope-list/hooks/useScopeListRows';
import { callScope } from '@/scope-list/utils/callScope';
import { MOST_ANSWERS_PER_LIST } from '@/scope-list/utils/findAllScopeRecords';
import { type FindRecords } from '~/generated/scope';

jest.mock('@/scope-list/utils/callScope', () => ({ callScope: jest.fn() }));
jest.mock('@/ui/utilities/state/jotai/hooks/useAtomStateValue', () => ({
  useAtomStateValue: () => ({ localeCatalog: undefined }),
}));
jest.mock('@/object-metadata/hooks/useObjectMetadataItems', () => {
  const objectMetadataItems: unknown[] = [];

  return { useObjectMetadataItems: () => ({ objectMetadataItems }) };
});

const titleField = { name: 'title' } as FieldMetadataItem;
const note = {
  id: 'note',
  nameSingular: 'note',
  fields: [titleField],
} as unknown as EnrichedObjectMetadataItem;
const input: Parameters<typeof useScopeListRows>[0] = {
  objectMetadataItem: note,
  fieldMetadataItems: [titleField],
  filters: [],
};

describe('useScopeListRows', () => {
  it('asks for the short form and gives up on a list that needs more than ten answers, so the view shows the table', async () => {
    const page = {
      rows: [{ id: 'one', title: 'One' }],
      next: { id: 'one' },
      withheld: [],
      asOf: '2026-12-12T00:00:00Z',
    };
    jest.mocked(callScope).mockResolvedValue(page);

    const { result } = renderHook(() => useScopeListRows(input));

    await waitFor(() => expect(result.current.status).toBe('failed'));
    expect(
      jest
        .mocked(callScope)
        .mock.calls.map(([, request]) => (request as FindRecords).limit),
    ).toEqual([100, ...Array(MOST_ANSWERS_PER_LIST).fill(2000)]);
    expect(jest.mocked(callScope).mock.calls[0][1]).toMatchObject({
      short: true,
    });
  });

  it('appends answers on first open but replaces visible rows only once after a column change', async () => {
    const pending: (() => void)[] = [];
    jest.mocked(callScope).mockReset();
    jest.mocked(callScope).mockImplementation(
      (_method, request) =>
        new Promise((resolve) =>
          pending.push(() =>
            resolve({
              rows: [{ id: `row ${pending.length}`, title: 'Row' }],
              next:
                (request as FindRecords).after === null ? { id: 'n' } : null,
              withheld: [],
              asOf: '2026-12-12T00:00:00Z',
            }),
          ),
        ),
    );

    const { result, rerender } = renderHook(useScopeListRows, {
      initialProps: input,
    });

    await waitFor(() => expect(pending).toHaveLength(1));
    pending[0]();
    await waitFor(() =>
      expect(result.current).toMatchObject({
        isComplete: false,
        rows: [{ id: 'row 1' }],
      }),
    );
    const firstRow =
      result.current.status === 'loaded' ? result.current.rows[0] : undefined;

    await waitFor(() => expect(pending).toHaveLength(2));
    pending[1]();
    await waitFor(() =>
      expect(result.current).toMatchObject({
        isComplete: true,
        rows: [{ id: 'row 1' }, { id: 'row 2' }],
      }),
    );
    expect(result.current.status === 'loaded' && result.current.rows[0]).toBe(
      firstRow,
    );
    expect(
      jest
        .mocked(callScope)
        .mock.calls.map(([, request]) => [
          (request as FindRecords).limit,
          (request as FindRecords).after,
        ]),
    ).toEqual([
      [100, null],
      [2000, { id: 'n' }],
    ]);

    const visible = result.current;
    rerender({ ...input, fieldMetadataItems: [] });
    await act(async () => pending[2]());
    expect(result.current).toBe(visible);

    await act(async () => pending[3]());
    expect(result.current).toMatchObject({
      isComplete: true,
      rows: [{ id: 'row 3' }, { id: 'row 4' }],
    });
  });

  it('withdraws the old rows as soon as the filters change', async () => {
    const page = {
      rows: [{ id: 'one' }, { id: 'two' }, { id: 'three' }],
      next: null,
      withheld: [],
      asOf: '2026-12-12T00:00:00Z',
    };
    jest
      .mocked(callScope)
      .mockReset()
      .mockResolvedValueOnce(page)
      .mockResolvedValueOnce({ ...page, rows: [page.rows[0]] });
    const { result, rerender } = renderHook(useScopeListRows, {
      initialProps: input,
    });

    await waitFor(() =>
      expect(result.current).toMatchObject({ rows: { length: 3 } }),
    );
    rerender({
      ...input,
      filters: [{ field: 'title', operand: 'CONTAINS', value: 'One' }],
    });
    expect(result.current).toEqual({ status: 'loading' });
    await waitFor(() =>
      expect(result.current).toMatchObject({ rows: [{ id: 'one' }] }),
    );
    expect(jest.mocked(callScope).mock.calls[1][1]).toMatchObject({
      limit: 100,
    });
  });

  it('asks a sorted list for full answers only, as before, and draws it once all have arrived', async () => {
    let answered = 0;
    jest.mocked(callScope).mockReset();
    jest.mocked(callScope).mockImplementation(async () => {
      answered += 1;

      return {
        rows: [{ id: `row ${answered}`, title: 'Row' }],
        next: answered < 2 ? { id: 'next' } : null,
        withheld: [],
        asOf: '2026-12-12T00:00:00Z',
      };
    });

    const { result } = renderHook(() =>
      useScopeListRows({ ...input, isSorted: true }),
    );

    await waitFor(() => expect(result.current.status).toBe('loaded'));
    expect(result.current).toMatchObject({
      isComplete: true,
      rows: [{ id: 'row 1' }, { id: 'row 2' }],
    });
    expect(
      jest
        .mocked(callScope)
        .mock.calls.map(([, request]) => (request as FindRecords).limit),
    ).toEqual([2000, 2000]);
  });

  it('loads a list that fits in ten answers', async () => {
    let answered = 0;
    jest.mocked(callScope).mockReset();
    jest.mocked(callScope).mockImplementation(async () => {
      answered += 1;

      return {
        rows: [{ id: `row ${answered}`, title: 'Row' }],
        next: answered < MOST_ANSWERS_PER_LIST ? { id: 'next' } : null,
        withheld: [],
        asOf: '2026-12-12T00:00:00Z',
      };
    });

    const { result } = renderHook(() => useScopeListRows(input));

    await waitFor(() => expect(result.current.status).toBe('loaded'));
    expect(result.current).toMatchObject({
      rows: { length: MOST_ANSWERS_PER_LIST },
    });
  });

  it('refreshes a related name even when the row timestamp did not change', async () => {
    const owner = {
      name: 'owner',
      type: 'RELATION',
      relation: {
        targetObjectMetadata: { id: 'person' },
        targetFieldMetadata: { id: 'notes' },
      },
    } as FieldMetadataItem;
    const answer = (name: string) => ({
      rows: [
        { id: 'one', owner: { id: 'same', name }, updatedAt: 'unchanged' },
      ],
      next: null,
      withheld: [],
      asOf: '2026-12-12T00:00:00Z',
    });
    const idle = { ...answer(''), rows: [], asOf: '2026-12-12T00:01:00Z' };
    jest
      .mocked(callScope)
      .mockReset()
      .mockResolvedValueOnce({
        ...answer('Old'),
        rows: [...answer('Old').rows, { id: 'two' }],
      })
      .mockResolvedValueOnce(idle)
      .mockResolvedValueOnce(idle)
      .mockResolvedValueOnce({ ...idle, asOf: '2026-12-12T00:02:00Z' })
      .mockResolvedValueOnce(answer('New'));
    const objectMetadataItem = { ...note, fields: [owner] };
    const { result } = renderHook(() =>
      useScopeListRows({
        ...input,
        objectMetadataItem,
        fieldMetadataItems: [owner],
      }),
    );
    await waitFor(() => expect(result.current.status).toBe('loaded'));
    const before = result.current;
    const poll = () =>
      act(async () => {
        window.dispatchEvent(new Event('focus'));
      });
    await poll();
    expect(result.current).toBe(before);
    expect(jest.mocked(callScope).mock.calls[2][1]).toMatchObject({
      relatedSince: '2026-12-11T23:59:50.000Z',
    });
    await poll();
    expect(callScope).toHaveBeenCalledTimes(5);
    expect(jest.mocked(callScope).mock.calls[4][1]).toMatchObject({
      relatedSince: '2026-12-12T00:00:50.000Z',
    });
    expect(result.current).toMatchObject({
      rows: [{ cellByFieldName: { owner: { text: 'New' } } }, { id: 'two' }],
    });
  });

  it('reads back a bulk delete during loading, including deletions beyond the poll limit', async () => {
    const page = {
      rows: [{ id: 'last', title: 'Last' }],
      next: null,
      withheld: [],
      asOf: '2026-12-12T00:00:00Z',
    };
    jest
      .mocked(callScope)
      .mockReset()
      .mockResolvedValueOnce(page)
      .mockResolvedValueOnce({
        ...page,
        rows: [],
        deleted: Array.from({ length: 2000 }, (_, index) => String(index)),
      })
      .mockResolvedValueOnce({ ...page, rows: [] });

    const { result } = renderHook(() => useScopeListRows(input));
    dispatchObjectRecordOperationBrowserEvent({
      objectMetadataItem: note,
      operation: { type: 'delete-many', deletedRecordIds: ['last'] },
    });

    await waitFor(() =>
      expect(result.current).toMatchObject({ status: 'loaded', rows: [] }),
    );
  });

  it('shows the table when a list on screen grows past ten answers on a reload, and stops polling', async () => {
    let hasGrown = false;
    jest.mocked(callScope).mockReset();
    jest.mocked(callScope).mockImplementation(async (_method, input) => {
      const asOf = '2026-12-12T00:00:00Z';

      if ((input as FindRecords).fields?.join() === 'updatedAt') {
        return {
          rows: [{ id: 'one', updatedAt: 'later' }],
          next: null,
          deleted: [],
          withheld: [],
          asOf,
        };
      }

      return {
        rows: [{ id: 'one', title: 'One' }],
        next: hasGrown ? { id: 'next' } : null,
        withheld: [],
        asOf,
      };
    });

    const { result } = renderHook(() => useScopeListRows(input));

    await waitFor(() => expect(result.current.status).toBe('loaded'));

    hasGrown = true;
    window.dispatchEvent(new Event('focus'));

    await waitFor(() => expect(result.current.status).toBe('failed'));
    const calls = jest.mocked(callScope).mock.calls.length;

    window.dispatchEvent(new Event('focus'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(callScope).toHaveBeenCalledTimes(calls);
  });
});
