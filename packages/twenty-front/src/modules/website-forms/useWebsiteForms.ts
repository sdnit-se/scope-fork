import { useEffect, useState } from 'react';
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
  view: Filters['view'];
  outside: Map<string, WebsiteSubmission>;
};

const matchesView = (view: Filters['view'], item: WebsiteSubmission) => {
  if (view === 'held')
    return item.state === 'held' && item.triageState !== 'spam';
  if (view === 'all') return item.triageState !== 'spam';
  return item.triageState === view;
};

const updatedCounts = (
  page: CachedPage,
  before: WebsiteSubmission,
  updated: WebsiteSubmission,
) => {
  const counts = { ...page.counts };
  if (before.triageState !== updated.triageState) {
    counts[before.triageState] = Math.max(0, counts[before.triageState] - 1);
    counts[updated.triageState]++;
  }
  counts.held = Math.max(
    0,
    counts.held +
      Number(matchesView('held', updated)) -
      Number(matchesView('held', before)),
  );

  // Marketing facets partition spam from all other views.
  const facetView = page.view === 'spam' ? 'spam' : 'all';
  const delta =
    Number(matchesView(facetView, updated)) -
    Number(matchesView(facetView, before));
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

export const useWebsiteForms = (filters: Filters, submissionId?: string) => {
  const query = queryFor(filters);
  const [page, setPage] = useState<CachedPage>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [pagination, setPagination] = useState<{
    key: string;
    cursor: string;
    attempt: number;
  }>();
  const key = query + '&refresh=' + version;
  const attempt = pagination?.key === key ? pagination.attempt : 0;
  const next = pagination?.key === key ? pagination.cursor : '';

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setFailed(false);
    if (!next) setPagination(undefined);
    const timer = setTimeout(async () => {
      try {
        const result = await websiteFormsApi.list(
          query + (next ? '&cursor=' + encodeURIComponent(next) : ''),
          signal,
        );
        if (signal.aborted) return;
        setPage((current) => {
          if (!next || current?.key !== key)
            return { ...result, key, view: filters.view, outside: new Map() };
          const rows = new Map(current.submissions.map((row) => [row.id, row]));
          for (const row of result.submissions) {
            const latest = current.outside.get(row.id) ?? row;
            if (!rows.has(row.id) && matchesView(current.view, latest))
              rows.set(row.id, latest);
          }
          return {
            ...current,
            nextCursor: result.nextCursor,
            submissions: [...rows.values()],
          };
        });
      } catch {
        if (!signal.aborted) setFailed(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, key, next, attempt, filters.view]);

  const data = page?.key === key ? page : undefined;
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
        if (!signal.aborted)
          setPage((current) =>
            current?.key === key
              ? {
                  ...current,
                  outside: new Map(current.outside).set(
                    submission.id,
                    submission,
                  ),
                }
              : current,
          );
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [missing, key]);

  const change = (before: WebsiteSubmission, updated: WebsiteSubmission) => {
    setPage((current) => {
      if (!current) return current;
      const cached =
        current.submissions.find((row) => row.id === updated.id) ??
        current.outside.get(updated.id);
      if (current.key !== key && !cached) return current;
      const counts = updatedCounts(current, cached ?? before, updated);
      const matches = matchesView(current.view, updated);
      const submissions = current.submissions
        .filter((row) => row.id !== updated.id || matches)
        .map((row) => (row.id === updated.id ? updated : row));
      if (matches && !submissions.some((row) => row.id === updated.id))
        submissions.unshift(updated);
      const outside = new Map(current.outside);
      if (matches) outside.delete(updated.id);
      else outside.set(updated.id, updated);
      return { ...current, counts, submissions, outside };
    });
  };
  const changeOwner = (formId: string, followUpOwnerId: string | null) => {
    setPage((current) => {
      if (!current) return current;
      const update = (form: WebsiteSubmissionsPage['activeForms'][number]) =>
        form.id === formId ? { ...form, followUpOwnerId } : form;
      return {
        ...current,
        activeForms: current.activeForms.map(update),
        submissions: current.submissions.map((item) =>
          item.form?.id === formId
            ? { ...item, form: update(item.form) }
            : item,
        ),
      };
    });
  };

  return {
    changeOwner,
    data,
    selected,
    change,
    loading,
    failed,
    refresh: () => setVersion((value) => value + 1),
    more: () =>
      setPagination({
        key,
        cursor: data?.nextCursor ?? '',
        attempt: attempt + 1,
      }),
  };
};
