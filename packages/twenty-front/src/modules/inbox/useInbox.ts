import { useStore } from 'jotai';
import { useEffect, useReducer, useRef } from 'react';
import {
  type InboxItem,
  type InboxItemPatch,
  type InboxResponse,
  type WebsiteSubmission,
} from 'twenty-shared/types';
import { useAtomState } from '@/ui/utilities/state/jotai/hooks/useAtomState';
import {
  adjustUnreadCount,
  inboxUnreadCountState,
  publishUnreadCount,
} from './inboxUnreadCountState';
import { inboxApi } from './inboxApi';

type State = {
  query: string;
  epoch: number;
  loading: boolean;
  failed: boolean;
  saveFailed: boolean;
  data?: InboxResponse;
};
type Action =
  | { type: 'filter'; query: string }
  | { type: 'refresh' }
  | { type: 'loaded'; epoch: number; data?: InboxResponse }
  | { type: 'change'; key: string; updated?: InboxItem; refresh: boolean }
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
    case 'change': {
      const { data } = state;
      const { key, updated } = action;
      const item = data?.items.find((row) => row.key === key);
      const next = {
        ...state,
        epoch: state.epoch + 1,
        saveFailed: false,
        loading: state.loading || action.refresh,
      };
      if (!item || !data) return next;
      const counts = { ...data.counts };
      if (!updated) {
        const view = item.dismissed
          ? 'dismissed'
          : item.snoozedUntil
            ? 'snoozed'
            : 'active';
        counts[view]--;
        counts.byKind = {
          ...counts.byKind,
          [item.kind]: counts.byKind[item.kind] - 1,
        };
      }
      return {
        ...next,
        data: {
          ...data,
          items: updated
            ? data.items.map((row) => (row.key === key ? updated : row))
            : data.items.filter((row) => row.key !== key),
          counts,
        },
      };
    }
    case 'finish':
      return {
        ...state,
        loading: state.loading || action.failed,
        saveFailed: state.saveFailed || action.failed,
      };
  }
};

export const useInbox = (query: string) => {
  const [state, dispatch] = useReducer(reduce, {
    query,
    epoch: 0,
    loading: true,
    failed: false,
    saveFailed: false,
  });
  const store = useStore();
  const [{ count, pending }, setInboxUnreadCount] = useAtomState(
    inboxUnreadCountState,
  );
  // oxlint-disable-next-line twenty/no-state-useref -- Preserve click order for overlapping writes, including automatic reads.
  const writes = useRef(Promise.resolve());
  if (state.query !== query) dispatch({ type: 'filter', query });
  const { epoch, loading } = state;
  useEffect(() => {
    if (!loading || pending) return;
    const version = store.get(inboxUnreadCountState.atom).epoch + 1;
    setInboxUnreadCount((current) => ({ ...current, epoch: version }));
    const controller = new AbortController();
    const { signal } = controller;
    void inboxApi.list(query, signal).then(
      (result) => {
        if (signal.aborted) return;
        setInboxUnreadCount(publishUnreadCount(version, result.counts.unread));
        dispatch({ type: 'loaded', epoch, data: result });
      },
      () => {
        if (!signal.aborted) dispatch({ type: 'loaded', epoch });
      },
    );
    return () => controller.abort();
  }, [epoch, query, pending, loading, store, setInboxUnreadCount]);

  const formSaved = (item: InboxItem, submission?: WebsiteSubmission) => {
    const task = submission?.task;
    const dueAt = task?.dueAt ?? null;
    const updated = submission && {
      ...item,
      submission,
      dueAt,
      urgent:
        submission.state === 'held' ||
        (!!dueAt && Date.parse(dueAt) < Date.now()),
      fingerprint: [submission.state, task?.id, dueAt, task?.status].join('|'),
    };
    setInboxUnreadCount(adjustUnreadCount(!updated && item.unread ? -1 : 0));
    dispatch({ type: 'change', key: item.key, updated, refresh: true });
  };

  const mutate = (item: InboxItem, patch: InboxItemPatch | 'complete') => {
    const action = patch === 'complete' ? 'complete' : patch.action;
    const updated =
      action === 'read' || action === 'unread'
        ? { ...item, unread: action === 'unread' }
        : undefined;
    const delta = Number(!!updated?.unread) - Number(item.unread);
    setInboxUnreadCount(adjustUnreadCount(delta, 1));
    dispatch({ type: 'change', key: item.key, updated, refresh: !updated });
    writes.current = writes.current.then(async () => {
      try {
        if (patch === 'complete') {
          if (!item.task) throw new Error();
          await inboxApi.complete(item.task.id);
        } else await inboxApi.patch(item.key, patch);
        setInboxUnreadCount(adjustUnreadCount(0, -1));
        dispatch({ type: 'finish', failed: false });
      } catch {
        setInboxUnreadCount(adjustUnreadCount(-delta, -1));
        dispatch({ type: 'finish', failed: true });
      }
    });
  };
  return {
    ...state,
    data: state.data && {
      ...state.data,
      counts: { ...state.data.counts, unread: count },
    },
    formSaved,
    mutate,
    refresh: () => dispatch({ type: 'refresh' }),
  };
};
