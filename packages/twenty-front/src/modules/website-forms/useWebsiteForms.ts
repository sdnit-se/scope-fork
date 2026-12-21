import { useEffect, useReducer, useState } from 'react';
import {
  type WebsiteSubmission,
  type WebsiteSubmissionsPage,
} from 'twenty-shared/types';
import { websiteFormsApi } from './websiteFormsApi';

export type Filters = {
  view: 'open' | 'all' | 'held' | 'handled' | 'spam';
  sourceFormId: string;
  event: string;
  q: string;
};

export const initialFilters: Filters = {
  view: 'open',
  sourceFormId: '',
  event: '',
  q: '',
};

const queryFor = ({ view, sourceFormId, event, q }: Filters) => {
  const params = new URLSearchParams({ view: view === 'held' ? 'all' : view });
  if (view === 'held') params.set('state', 'held');
  if (sourceFormId) params.set('sourceFormId', sourceFormId);
  if (event) params.set('event', event);
  if (q.trim()) params.set('q', q.trim());
  return params.toString();
};

type CachedPage = WebsiteSubmissionsPage & {
  key: string;
  filters: Filters;
  outside: Map<string, WebsiteSubmission>;
};

type Pagination = {
  key: string;
  cursor: string;
  attempt: number;
};

type State = {
  key: string;
  epoch: number;
  silent: number;
  pollToken: number;
  refreshing: boolean;
  page?: CachedPage;
  pagination?: Pagination;
};

type Action =
  | { type: 'sync'; key: string }
  | {
      type: 'loaded';
      epoch: number;
      filters: Filters;
      next: string;
      result: WebsiteSubmissionsPage;
    }
  | { type: 'failed'; epoch: number }
  | {
      type: 'settled';
      originEpoch: number;
      pollToken: number;
      submission: WebsiteSubmission;
    }
  | { type: 'detail'; epoch: number; submission: WebsiteSubmission }
  | {
      type: 'change';
      originEpoch: number;
      before: WebsiteSubmission;
      updated: WebsiteSubmission;
    }
  | { type: 'owner'; formId: string; followUpOwnerId: string | null }
  | { type: 'more'; key: string; cursor: string };

const matchesQuery = (query: string, item: WebsiteSubmission) => {
  const needle = query.toLowerCase();
  const text = [
    item.sourceFormId,
    item.pageUrl,
    item.name,
    item.email,
    item.company,
    item.phone,
    item.message,
    item.eventName,
    ...item.fields.map((field) =>
      Array.isArray(field.value) ? field.value.join(' ') : field.value,
    ),
  ]
    .filter(Boolean)
    .join('\n')
    .toLowerCase();
  return text.includes(needle);
};

const matchesBaseFilters = (filters: Filters, item: WebsiteSubmission) => {
  if (filters.view === 'held' && item.state !== 'held') return false;
  if (filters.sourceFormId && item.sourceFormId !== filters.sourceFormId)
    return false;
  if (filters.event && item.eventName !== filters.event) return false;
  const trimmed = filters.q.trim();
  if (trimmed && !matchesQuery(trimmed, item)) return false;
  return true;
};

const matchesView = (view: Filters['view'], item: WebsiteSubmission) => {
  if (view === 'held')
    return item.state === 'held' && item.triageState !== 'spam';
  if (view === 'all') return item.triageState !== 'spam';
  return item.triageState === view;
};

const matchesFilters = (filters: Filters, item: WebsiteSubmission) =>
  matchesBaseFilters(filters, item) && matchesView(filters.view, item);

const updatedCounts = (
  page: CachedPage,
  before: WebsiteSubmission,
  updated: WebsiteSubmission,
) => {
  const wasInFiltered = matchesBaseFilters(page.filters, before);
  const isInFiltered = matchesBaseFilters(page.filters, updated);
  const counts = { ...page.counts };
  if (
    wasInFiltered !== isInFiltered ||
    before.triageState !== updated.triageState
  ) {
    if (wasInFiltered)
      counts[before.triageState] = Math.max(0, counts[before.triageState] - 1);
    if (isInFiltered) counts[updated.triageState]++;
  }
  const wasHeld =
    wasInFiltered && before.state === 'held' && before.triageState !== 'spam';
  const isHeld =
    isInFiltered && updated.state === 'held' && updated.triageState !== 'spam';
  counts.held = Math.max(0, counts.held + Number(isHeld) - Number(wasHeld));

  // Marketing facets partition spam from all other views within the filtered set.
  const wasInFacet =
    wasInFiltered &&
    (before.triageState === 'spam') === (page.filters.view === 'spam');
  const isInFacet =
    isInFiltered &&
    (updated.triageState === 'spam') === (page.filters.view === 'spam');
  const delta = Number(isInFacet) - Number(wasInFacet);
  if (!delta) return counts;
  const { sourceFormId, eventName } = updated;
  counts.byForm = { ...counts.byForm };
  const total = (counts.byForm[sourceFormId] ?? 0) + delta;
  if (total > 0) counts.byForm[sourceFormId] = total;
  else delete counts.byForm[sourceFormId];
  if (eventName) {
    const count =
      (counts.events.find((event) => event.name === eventName)?.count ?? 0) +
      delta;
    counts.events = counts.events.filter((event) => event.name !== eventName);
    if (count > 0) counts.events.push({ name: eventName, count });
  }
  return counts;
};

const reduce = (state: State, action: Action): State => {
  switch (action.type) {
    case 'sync':
      if (state.key === action.key) return state;
      return {
        key: action.key,
        epoch: state.epoch + 1,
        silent: 0,
        pollToken: 0,
        refreshing: false,
        page: undefined,
        pagination: undefined,
      };
    case 'loaded': {
      if (state.epoch !== action.epoch) return state;
      const current = state.page;
      if (!action.next || current?.key !== state.key)
        return {
          ...state,
          refreshing: false,
          page: {
            ...action.result,
            key: state.key,
            filters: action.filters,
            outside: new Map(),
          },
        };
      const rows = new Map(current.submissions.map((row) => [row.id, row]));
      for (const row of action.result.submissions) {
        const latest = current.outside.get(row.id) ?? row;
        if (!rows.has(row.id) && matchesFilters(current.filters, latest))
          rows.set(row.id, latest);
      }
      return {
        ...state,
        refreshing: false,
        page: {
          ...current,
          nextCursor: action.result.nextCursor,
          submissions: [...rows.values()],
        },
      };
    }
    case 'failed':
      if (state.epoch !== action.epoch) return state;
      return { ...state, refreshing: false };
    case 'settled': {
      const current = state.page;
      if (
        state.refreshing ||
        state.epoch !== action.originEpoch ||
        state.pollToken !== action.pollToken ||
        !current ||
        current.key !== state.key
      )
        return state;
      const updated = action.submission;
      const cached =
        current.submissions.find((row) => row.id === updated.id) ??
        current.outside.get(updated.id);
      if (!cached || cached.state !== 'pending') return state;
      const counts = updatedCounts(current, cached, updated);
      const matches = matchesFilters(current.filters, updated);
      const submissions = current.submissions
        .filter((row) => row.id !== updated.id || matches)
        .map((row) => (row.id === updated.id ? updated : row));
      const outside = new Map(current.outside);
      if (matches) outside.delete(updated.id);
      else outside.set(updated.id, updated);
      return {
        ...state,
        page: { ...current, counts, submissions, outside },
      };
    }
    case 'detail': {
      if (state.epoch !== action.epoch || !state.page) return state;
      return {
        ...state,
        page: {
          ...state.page,
          outside: new Map(state.page.outside).set(
            action.submission.id,
            action.submission,
          ),
        },
      };
    }
    case 'change': {
      const current = state.page;
      // When a refresh is pending or the view epoch moved while a save was in
      // flight, re-fetch silently after the save instead of guessing deltas or
      // letting an older fetch overwrite the result.
      if (
        state.refreshing ||
        state.epoch !== action.originEpoch ||
        !current ||
        current.key !== state.key
      ) {
        return {
          ...state,
          epoch: state.epoch + 1,
          silent: state.silent + 1,
          refreshing: true,
          pagination: undefined,
        };
      }
      const { before, updated } = action;
      const cached =
        current.submissions.find((row) => row.id === updated.id) ??
        current.outside.get(updated.id);
      const counts = updatedCounts(current, cached ?? before, updated);
      const matches = matchesFilters(current.filters, updated);
      const submissions = current.submissions
        .filter((row) => row.id !== updated.id || matches)
        .map((row) => (row.id === updated.id ? updated : row));
      if (matches && !submissions.some((row) => row.id === updated.id))
        submissions.unshift(updated);
      const outside = new Map(current.outside);
      if (matches) outside.delete(updated.id);
      else outside.set(updated.id, updated);
      return {
        ...state,
        pollToken: state.pollToken + 1,
        page: { ...current, counts, submissions, outside },
      };
    }
    case 'owner': {
      if (!state.page) return state;
      const update = (form: WebsiteSubmissionsPage['activeForms'][number]) =>
        form.id === action.formId
          ? { ...form, followUpOwnerId: action.followUpOwnerId }
          : form;
      const page = {
        ...state.page,
        activeForms: state.page.activeForms.map(update),
        submissions: state.page.submissions.map((item) =>
          item.form?.id === action.formId
            ? { ...item, form: update(item.form) }
            : item,
        ),
      };
      if (state.refreshing) {
        return {
          ...state,
          epoch: state.epoch + 1,
          silent: state.silent + 1,
          refreshing: true,
          pagination: undefined,
          page,
        };
      }
      return { ...state, page };
    }
    case 'more': {
      if (state.key !== action.key || state.refreshing) return state;
      const attempt =
        state.pagination?.key === action.key ? state.pagination.attempt + 1 : 1;
      return {
        ...state,
        pagination: { key: action.key, cursor: action.cursor, attempt },
      };
    }
  }
};

export const useWebsiteForms = (
  filters: Filters,
  submissionId?: string,
  watchPending = true,
) => {
  const { view, sourceFormId, event, q } = filters;
  const query = queryFor(filters);
  const [version, setVersion] = useState(0);
  const key = query + '&refresh=' + version;
  const [state, dispatch] = useReducer(reduce, {
    key,
    epoch: 0,
    silent: 0,
    pollToken: 0,
    refreshing: false,
  });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [polls, setPolls] = useState<{
    key: string;
    counts: Record<string, number>;
  }>({ key, counts: {} });

  if (state.key !== key) dispatch({ type: 'sync', key });

  const { epoch, silent, pollToken, refreshing } = state;
  const originEpoch = refreshing ? -1 : epoch;
  const attempt = state.pagination?.key === key ? state.pagination.attempt : 0;
  const next = state.pagination?.key === key ? state.pagination.cursor : '';
  const data = state.page?.key === key ? state.page : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const isSilentRefresh = silent > 0 && !next;
    if (!isSilentRefresh) setLoading(true);
    setFailed(false);
    const timer = setTimeout(async () => {
      try {
        const result = await websiteFormsApi.list(
          query + (next ? '&cursor=' + encodeURIComponent(next) : ''),
          signal,
        );
        if (signal.aborted) return;
        dispatch({
          type: 'loaded',
          epoch,
          filters: { view, sourceFormId, event, q },
          next,
          result,
        });
      } catch {
        if (!signal.aborted) {
          setFailed(true);
          dispatch({ type: 'failed', epoch });
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, epoch, silent, next, attempt, view, sourceFormId, event, q]);

  const listed = data?.submissions.find((item) => item.id === submissionId);
  const selected =
    listed ?? (submissionId ? data?.outside.get(submissionId) : undefined);
  const missing = data && submissionId && !selected ? submissionId : undefined;
  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    const { signal } = controller;
    setFailed(false);
    void websiteFormsApi
      .detail(missing, signal)
      .then(({ submission }) => {
        if (!signal.aborted) dispatch({ type: 'detail', epoch, submission });
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [missing, epoch]);

  const pollCounts = polls.key === key ? polls.counts : {};
  const canPoll = (row?: WebsiteSubmission) =>
    Boolean(row && row.state === 'pending' && (pollCounts[row.id] ?? 0) < 5);
  const pendingId =
    watchPending && data && !loading && !failed && !refreshing
      ? canPoll(selected)
        ? selected?.id
        : data.submissions.find((row) => canPoll(row))?.id
      : undefined;
  const pollCount = pendingId ? (pollCounts[pendingId] ?? 0) : 0;
  useEffect(() => {
    if (!pendingId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const recordAttempt = () =>
      setPolls((current) => {
        const counts = current.key === key ? current.counts : {};
        return {
          key,
          counts: { ...counts, [pendingId]: (counts[pendingId] ?? 0) + 1 },
        };
      });
    const timer = setTimeout(() => {
      void websiteFormsApi
        .detail(pendingId, signal)
        .then(({ submission }) => {
          if (signal.aborted) return;
          if (submission.state !== 'pending')
            dispatch({ type: 'settled', originEpoch, pollToken, submission });
          else recordAttempt();
        })
        .catch(() => {
          if (!signal.aborted) recordAttempt();
        });
    }, 3000);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [pendingId, pollCount, originEpoch, pollToken, key]);

  return {
    changeOwner: (formId: string, followUpOwnerId: string | null) =>
      dispatch({ type: 'owner', formId, followUpOwnerId }),
    data,
    selected,
    change: (before: WebsiteSubmission, updated: WebsiteSubmission) =>
      dispatch({ type: 'change', originEpoch, before, updated }),
    loading,
    reconciling: refreshing,
    failed,
    refresh: () => setVersion((value) => value + 1),
    more: () => dispatch({ type: 'more', key, cursor: data?.nextCursor ?? '' }),
  };
};
