import { useEffect, useReducer, useRef } from 'react';
import {
  type InboxItem,
  type InboxItemPatch,
  type InboxResponse,
} from 'twenty-shared/types';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';
import { inboxUnreadCountState } from './inboxUnreadCountState';
import { inboxApi } from './inboxApi';

type State = {
  query: string;
  epoch: number;
  pending: number;
  loading: boolean;
  failed: boolean;
  saveFailed: boolean;
  data?: InboxResponse;
};
type Action =
  | { type: 'filter'; query: string }
  | { type: 'refresh' }
  | { type: 'loaded'; epoch: number; data?: InboxResponse }
  | { type: 'begin'; key: string; unread?: boolean }
  | { type: 'finish'; failed: boolean };

const reduce = (state: State, action: Action): State => {
  switch (action.type) {
    case 'filter':
      return {
        ...state,
        query: action.query,
        epoch: state.epoch + 1,
        data: undefined,
        loading: true,
        failed: false,
      };
    case 'refresh':
      return {
        ...state,
        epoch: state.epoch + 1,
        loading: true,
        failed: false,
        saveFailed: false,
      };
    case 'loaded':
      if (state.epoch !== action.epoch) return state;
      return {
        ...state,
        loading: false,
        failed: !action.data,
        data: action.data ?? state.data,
      };
    case 'begin': {
      const { data } = state;
      const { key, unread } = action;
      const item = data?.items.find((row) => row.key === key);
      const next = {
        ...state,
        epoch: state.epoch + 1,
        pending: state.pending + 1,
        saveFailed: false,
        loading: state.loading || unread === undefined,
      };
      if (!item || !data) return next;
      const items =
        unread === undefined
          ? data.items.filter((row) => row.key !== key)
          : data.items.map((row) =>
              row.key === key ? { ...row, unread } : row,
            );
      return {
        ...next,
        data: {
          ...data,
          items,
          counts: {
            ...data.counts,
            unread: data.counts.unread + Number(!!unread) - Number(item.unread),
          },
        },
      };
    }
    case 'finish':
      return {
        ...state,
        pending: state.pending - 1,
        loading: state.loading || action.failed,
        saveFailed: state.saveFailed || action.failed,
      };
  }
};

export const useInbox = (query: string) => {
  const [state, dispatch] = useReducer(reduce, {
    query,
    epoch: 0,
    pending: 0,
    loading: true,
    failed: false,
    saveFailed: false,
  });
  const setInboxUnreadCount = useSetAtomState(inboxUnreadCountState);
  // oxlint-disable-next-line twenty/no-state-useref -- Preserve click order for overlapping writes, including automatic reads.
  const writes = useRef(Promise.resolve());
  if (state.query !== query) dispatch({ type: 'filter', query });
  const { epoch, pending, loading, data } = state;
  useEffect(() => {
    if (!loading || pending) return;
    const controller = new AbortController();
    const { signal } = controller;
    void inboxApi.list(query, signal).then(
      (result) => {
        if (!signal.aborted) dispatch({ type: 'loaded', epoch, data: result });
      },
      () => {
        if (!signal.aborted) dispatch({ type: 'loaded', epoch });
      },
    );
    return () => controller.abort();
  }, [epoch, query, pending, loading]);

  useEffect(() => {
    if (!data) return;
    const checkedAt = Date.now();
    setInboxUnreadCount((previous) => ({
      count: data.counts.unread,
      checkedAt,
      epoch: previous.epoch + 1,
    }));
  }, [data, setInboxUnreadCount]);

  const mutate = (item: InboxItem, patch: InboxItemPatch | 'complete') => {
    const action = patch === 'complete' ? 'complete' : patch.action;
    dispatch({
      type: 'begin',
      key: item.key,
      unread:
        action === 'read' ? false : action === 'unread' ? true : undefined,
    });
    writes.current = writes.current.then(async () => {
      try {
        if (patch === 'complete') {
          if (!item.task) throw new Error();
          await inboxApi.complete(item.task.id);
        } else await inboxApi.patch(item.key, patch);
        dispatch({ type: 'finish', failed: false });
      } catch {
        dispatch({ type: 'finish', failed: true });
      }
    });
  };
  return { ...state, mutate, refresh: () => dispatch({ type: 'refresh' }) };
};
