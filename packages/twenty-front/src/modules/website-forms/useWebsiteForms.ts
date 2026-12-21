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

export const useWebsiteForms = (filters: Filters, submissionId?: string) => {
  const query = queryFor(filters);
  const [page, setPage] = useState<WebsiteSubmissionsPage>();
  const [outside, setOutside] = useState<WebsiteSubmission>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [pagination, setPagination] = useState<{
    key: string;
    cursor: string;
  }>();
  const key = query + '&refresh=' + version;
  const [loadedKey, setLoadedKey] = useState('');
  const next = pagination?.key === key ? pagination.cursor : '';

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setFailed(false);
    if (!next) {
      setPagination(undefined);
      setOutside(undefined);
    }
    const timer = setTimeout(async () => {
      try {
        const result = await websiteFormsApi.list(
          query + (next ? '&cursor=' + encodeURIComponent(next) : ''),
          signal,
        );
        if (signal.aborted) return;
        setPage((current) =>
          next && current
            ? {
                ...result,
                submissions: [...current.submissions, ...result.submissions],
              }
            : result,
        );
        setLoadedKey(key);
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
  }, [query, key, next]);

  const data = loadedKey === key ? page : undefined;
  const listed = data?.submissions.find((item) => item.id === submissionId);
  const selected =
    listed ?? (outside?.id === submissionId ? outside : undefined);
  const missing = data && submissionId && !selected ? submissionId : undefined;
  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    const { signal } = controller;
    setFailed(false);
    void websiteFormsApi
      .detail(missing, signal)
      .then(({ submission }) => {
        if (!signal.aborted) setOutside(submission);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [missing]);

  const change = (before: WebsiteSubmission, updated: WebsiteSubmission) => {
    setOutside(updated);
    setPage((current) => {
      if (!current || current !== data) return current;
      const counts = { ...current.counts };
      if (before.triageState !== updated.triageState) {
        counts[before.triageState] = Math.max(
          0,
          counts[before.triageState] - 1,
        );
        counts[updated.triageState]++;
        if (updated.state === 'held') {
          if (updated.triageState === 'spam')
            counts.held = Math.max(0, counts.held - 1);
          if (before.triageState === 'spam') counts.held++;
        }
      }
      const matches =
        filters.view === 'all' || filters.view === 'held'
          ? updated.triageState !== 'spam'
          : updated.triageState === filters.view;
      const submissions = current.submissions
        .filter((row) => row.id !== updated.id || matches)
        .map((row) => (row.id === updated.id ? updated : row));
      if (matches && !submissions.some((row) => row.id === updated.id))
        submissions.unshift(updated);
      return { ...current, counts, submissions };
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
    more: () => setPagination({ key, cursor: data?.nextCursor ?? '' }),
  };
};
