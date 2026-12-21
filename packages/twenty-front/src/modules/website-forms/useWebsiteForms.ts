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
  filters: Filters;
  outside: Map<string, WebsiteSubmission>;
};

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

export const useWebsiteForms = (filters: Filters, submissionId?: string) => {
  const { view, sourceFormId, event, q } = filters;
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
            return {
              ...result,
              key,
              filters: { view, sourceFormId, event, q },
              outside: new Map(),
            };
          const rows = new Map(current.submissions.map((row) => [row.id, row]));
          for (const row of result.submissions) {
            const latest = current.outside.get(row.id) ?? row;
            if (!rows.has(row.id) && matchesFilters(current.filters, latest))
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
  }, [query, key, next, attempt, view, sourceFormId, event, q]);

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
      const counts = updatedCounts(current, cached ?? before, updated);
      const matches = matchesFilters(current.filters, updated);
      const submissions = current.submissions
        .filter((row) => row.id !== updated.id || matches)
        .map((row) => (row.id === updated.id ? updated : row));
      if (matches && !submissions.some((row) => row.id === updated.id)) {
        if (current.key === key) submissions.unshift(updated);
        else submissions.push(updated);
      }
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
