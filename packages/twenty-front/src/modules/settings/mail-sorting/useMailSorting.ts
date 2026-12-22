import { plural, t } from '@lingui/core/macro';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { z } from 'zod';
import { REACT_APP_SERVER_BASE_URL } from '~/config';
import { defaultLabels } from './getExampleReview';

const text = z.string();
const flag = z.boolean();
const keys = z.array(text);
const rule = z.object({
  field: z.enum(['from', 'to', 'subject']),
  contains: text,
});
const label = z.object({
  key: text.min(1),
  name: text,
  on: flag,
  action: z.enum(['label', 'skipInbox']),
  when: z.array(rule).optional(),
  ask: text.optional(),
});
const config = z.object({ labels: z.array(label), model: text.optional() });
const why = z.object({
  who: text.nullable(),
  what: text.nullable(),
  by: z.record(text, z.enum(['kind', 'rule', 'ask'])),
});
const mail = z.object({
  id: text.min(1),
  threadId: text,
  fromName: text,
  fromAddress: text,
  subject: text,
  snippet: text,
  date: text,
  inInbox: flag,
  alreadySorted: flag.optional(),
  corrected: flag.optional(),
  labels: keys,
  skipsInbox: flag,
  outcome: z.enum(['alone', 'labelled', 'undecided']),
  held: text.nullable(),
  why,
  evidence: z.looseObject({
    mail: z.looseObject({ id: text }),
    facts: z.looseObject({ sender: text }).optional(),
  }),
});
const savedReview = z.object({
  previewId: text.min(1),
  readAt: z.int().positive(),
  account: text.min(1),
  connectionId: text.optional(),
  revision: text.optional(),
  automatic: flag,
  factsScope: text.optional(),
  config: config.optional(),
  labels: z.array(label.extend({ canSkipInbox: flag })),
  mails: z
    .array(mail.refine((row) => row.id === row.evidence.mail.id))
    .max(200),
  unasked: keys,
  unread: z.int().nonnegative(),
  total: z.int().nonnegative(),
});
export type Rule = z.infer<typeof rule>;
export type Label = z.infer<typeof label>;
export type Mail = z.infer<typeof mail>;
export type Why = z.infer<typeof why>;
type Saved = z.infer<typeof savedReview>;
export type Review = Partial<Saved> &
  Pick<Saved, 'labels' | 'mails' | 'unasked'>;
export type Entry = {
  id: string;
  at: string;
  sender: string;
  subject: string;
  threadId?: string;
  labels: string[];
  labelKeys?: string[];
  archived: boolean;
  source: 'incoming' | 'inbox' | 'correction';
  pending?: boolean;
  undone: boolean | null;
  why?: Why;
  held?: string | null;
  senderFact?: string;
  undoable?: boolean;
};
export type HistoryPage = { entries: Entry[]; more: boolean };
export type Status = {
  available: boolean;
  account?: string;
  connectionId?: string;
  revision?: string;
  config?: Review['config'];
  canLabel?: boolean;
  automatic?: boolean;
  history?: HistoryPage;
  checkedAt?: number;
  retrying?: boolean;
  factsScope?: string;
  interrupted?: boolean;
  undoCount?: number;
  plan?: { id: string; count: number; leaving: number; future: boolean };
};
export type Tab = 'activity' | 'labels' | 'preview';
export type Operation =
  | 'stop'
  | 'undo'
  | 'disconnect'
  | 'reconnect'
  | 'start'
  | 'incoming';
type Action =
  | 'confirm'
  | 'cancel'
  | 'connect'
  | 'save'
  | 'correct'
  | 'resolve'
  | 'undoEntry'
  | 'checkNow';
const IN_PLACE: string[] = [
  'correct',
  'save',
  'resolve',
  'undoEntry',
  'checkNow',
];
const UNVERSIONED: string[] = ['undoEntry', 'checkNow'];
const FRESH_PREVIEW = 600_000;
export const tabPreview = (review?: Review | null) => {
  const key = 'mail-sorting.preview';
  try {
    if (review === undefined) {
      const saved = sessionStorage.getItem(key);
      return saved ? savedReview.parse(JSON.parse(saved)) : undefined;
    }
    sessionStorage.removeItem(key);
    if (review) sessionStorage.setItem(key, JSON.stringify(review));
  } catch {
    return;
  }
};
const returning = () => {
  const result = new URLSearchParams(location.search).get('sortera');
  if (result === 'failed')
    return t`Could not connect. Choose the same Google account and allow the requested access.`;
  if (result === 'cancelled')
    return t`Google connection cancelled. Nothing changed in Gmail.`;
  if (result === 'connected')
    return t`Gmail connected. Nothing has changed yet.`;
  return '';
};
export const useMailSorting = (initial?: Status) => {
  const [request, setRequest] = useState<AbortController>();
  useEffect(() => () => request?.abort(), [request]);
  const [mutation, setMutation] = useState<AbortController>();
  useEffect(() => () => mutation?.abort(), [mutation]);
  const [status, setStatus] = useState<Status | null | undefined>(initial);
  const [preview, setPreview] = useState<
    Review | null | 'cancelled' | 'refresh'
  >();
  const [previewKey, setPreviewKey] = useState(0);
  const [previewBlocked, setPreviewBlocked] = useState(false);
  const [tab, setTab] = useState<Tab>('activity');
  const [partial, setPartial] = useState(0);
  const [dialog, setDialog] = useState<Operation>();
  const [running, setRunning] = useState<string>();
  const [notice, setNotice] = useState(returning);
  const [toast, setToast] = useState<string>();
  const busy = !!running;
  // oxlint-disable-next-line twenty/no-state-useref
  const live = useRef<{ running?: string; request?: AbortController }>({});
  const setOp = (next?: string) => {
    live.current.running = next;
    setRunning(next);
  };
  const abortRequest = () => {
    live.current.request?.abort();
    live.current.request = undefined;
    setRequest(undefined);
  };
  const startRequest = () => {
    live.current.request?.abort();
    const controller = new AbortController();
    live.current.request = controller;
    setRequest(controller);
    return controller.signal;
  };
  const previewLocked = () =>
    ['save', 'status'].includes(live.current.running ?? running ?? '');
  const begin = () => {
    const controller = new AbortController();
    setMutation(controller);
    return controller.signal;
  };
  const bump = () => setPreviewKey((count) => count + 1);
  const clearPreview = () => {
    tabPreview(null);
    abortRequest();
    setPreview(undefined);
    bump();
  };
  const discard = () => {
    tabPreview(null);
    setPreview('refresh');
    bump();
    setDialog(undefined);
  };
  const invalidatePreview = () => {
    abortRequest();
    discard();
  };
  const reset = () => {
    clearPreview();
    setTab('activity');
  };
  const post = async (body: object, signal?: AbortSignal) => {
    const url = `${REACT_APP_SERVER_BASE_URL}/rest/metadata/mail-sorting`;
    const response = await fetch('action' in body ? url : url + '/personal', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

    if (
      !signal?.aborted &&
      [400, 409].includes(response.status) &&
      'previewId' in body
    )
      discard();
    if (!response.ok) throw new Error();
    return response;
  };
  const send = <Result>(body: object, signal?: AbortSignal) =>
    post(body, signal).then((response): Promise<Result> => response.json());
  const load = (signal?: AbortSignal) =>
    send<Status>({ action: 'status' }, signal).catch(() => null);
  const sameAccount = (next?: Partial<Status> | null, current = status) =>
    next?.account === current?.account &&
    next?.connectionId === current?.connectionId;
  const sameSorting = (next?: Partial<Status> | null, current = status) =>
    sameAccount(next, current) &&
    Boolean(next?.automatic) === Boolean(current?.automatic) &&
    next?.factsScope === current?.factsScope;
  const matches = (next?: Partial<Status> | null, current = status) =>
    sameSorting(next, current) && next?.revision === current?.revision;
  const refreshStatus = async () => {
    const signal = begin();
    const state = await load(signal);
    if (signal.aborted) return;
    const active =
      typeof preview === 'object' && preview !== null ? preview : undefined;
    if (!state?.account) {
      if (state) reset();
      else {
        abortRequest();
        setPreview(undefined);
        bump();
      }
    } else if (
      (status && !matches(state)) ||
      (active && !matches(active, state))
    ) {
      if (
        (status && !sameAccount(state)) ||
        (active && !sameAccount(active, state))
      )
        reset();
      else invalidatePreview();
    } else {
      const saved = tabPreview();
      if (saved && !sameSorting(saved, state)) tabPreview(null);
    }
    setStatus(state);
  };
  const mount = useEffectEvent(() => {
    const url = new URL(location.href);
    if (url.searchParams.has('sortera')) {
      url.searchParams.delete('sortera');
      window.history.replaceState(window.history.state, '', url);
    }
    if (!initial) void refreshStatus();
  });
  useEffect(() => {
    const timer = setTimeout(mount, 0);
    return () => clearTimeout(timer);
  }, []);
  const openPreview = async (force = false, keep = 0) => {
    if (!force && !status?.account) return;
    if (previewLocked()) return;
    setTab('preview');
    const saved = force ? undefined : tabPreview();
    if (saved && status && !sameSorting(saved)) tabPreview(null);
    const usable =
      saved &&
      status &&
      sameSorting(saved) &&
      !saved.unread &&
      saved.total === saved.mails.length &&
      saved.readAt <= Date.now() &&
      Date.now() - saved.readAt < FRESH_PREVIEW;
    if (
      !force &&
      !usable &&
      typeof preview === 'object' &&
      preview !== null &&
      status &&
      sameSorting(preview, status) &&
      (!preview.previewId || preview.revision === status.revision)
    )
      return;
    setPartial(0);
    const signal = startRequest();
    if (usable && saved.revision === status.revision) {
      if (
        typeof preview !== 'object' ||
        preview?.previewId !== saved.previewId ||
        preview?.revision !== saved.revision
      )
        bump();
      return setPreview(saved);
    }
    let staleDecide = false;
    if (usable) {
      setPreview(undefined);
      bump();
      const { account, revision, automatic, factsScope } = status;
      const labels = defaultLabels();
      const config = status.config ?? { labels };
      try {
        const data = await send<Review>(
          {
            action: 'decide',
            account,
            revision,
            previewId: saved.previewId,
            mails: saved.mails.map((mail) => mail.evidence),
            config,
            ask: false,
          },
          signal,
        );
        if (signal.aborted) return;
        const kept = new Map(
          saved.mails
            .filter((row) => row.corrected || row.alreadySorted)
            .map((row) => [row.id, row]),
        );
        const { previewId, readAt, total } = saved;
        const next = {
          ...saved,
          ...data,
          previewId,
          readAt,
          total,
          unread: 0,
          mails: data.mails.map((row) => kept.get(row.id) ?? row),
          revision,
          automatic: !!automatic,
          factsScope,
          config,
        };
        tabPreview(next);
        bump();
        return setPreview(next);
      } catch {
        if (signal.aborted) return;
        staleDecide = true;
      }
    }
    const state = force || staleDecide ? await load(signal) : status;
    if (signal.aborted) return;
    if (keep && !matches(state)) keep = 0;
    if (force || staleDecide) setStatus(state);
    if (!state?.account || state.plan || (status && !sameAccount(state))) {
      if (state) reset();
      if (!state) {
        abortRequest();
        setPreview(null);
        bump();
      }
      return;
    }
    tabPreview(null);
    const review: Review = {
      account: state.account,
      connectionId: state.connectionId,
      revision: state.revision,
      automatic: !!state.automatic,
      factsScope: state.factsScope,
      labels: (state.config?.labels ?? defaultLabels()).map((label) => ({
        ...label,
        canSkipInbox: false,
      })),
      mails: [],
      unasked: [],
    };
    if (!keep) {
      bump();
      setPreview({ ...review });
    }
    const { mails } = review;
    let frame = 0;
    const cancelFrame = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };
    signal.addEventListener('abort', cancelFrame, { once: true });
    const show = () => {
      frame = 0;
      if (signal.aborted) return;
      if (review.previewId || (mails.length && mails.length >= keep))
        setPreview({ ...review, mails: mails.slice() });
    };
    try {
      const { account, connectionId, revision, automatic } = state;
      const { body } = await post(
        { account, connectionId, revision, automatic },
        signal,
      );
      const reader = body?.pipeThrough(new TextDecoderStream()).getReader();
      let rest = '';
      let summary: Partial<Review> | undefined;
      while (reader && !signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (rest + value).split('\n');
        rest = lines.pop() ?? '';
        if (!frame) frame = requestAnimationFrame(show);
        for (const line of lines) {
          const { mail, ...fields }: Partial<Review> & { mail?: Mail } =
            JSON.parse(line);
          if (summary || 'failed' in fields) throw new Error();
          if (mail) mails.push(mail);
          else if (fields.previewId) summary = fields;
          else Object.assign(review, fields);
        }
      }
      if (signal.aborted || rest || !summary) throw new Error();
      Object.assign(review, summary);
      if (!review.unread) {
        Object.assign(review, {
          account,
          connectionId,
          revision,
          automatic,
          factsScope: state.factsScope,
          readAt: Date.now(),
          config: state.config,
        });
        tabPreview({ ...review, mails });
      }
      if (!frame) frame = requestAnimationFrame(show);
    } catch {
      cancelFrame();
      if (signal.aborted) return;
      if (mails.length || keep) setPartial(Math.max(keep, mails.length));
      else setPreview(null);
    }
  };
  const run = async (
    action: Operation | Action,
    options: object = {},
  ): Promise<Status | undefined> => {
    if (busy || live.current.running) return undefined;
    setOp(action);
    setNotice('');
    const signal = begin();
    const command = {
      action,
      account: status?.account,
      connectionId: status?.connectionId,
      ...(UNVERSIONED.includes(action) ? {} : { revision: status?.revision }),
      ...(action === 'save' ? { automatic: !!status?.automatic } : {}),
      ...options,
    };
    const seen = new Set(status?.history?.entries.map((entry) => entry.id));
    try {
      let result = await send<Status & { url?: string }>(command, signal);
      const moved = !sameAccount(result);
      const stay = IN_PLACE.includes(action) && !moved;
      if (result.url) {
        if (!stay) tabPreview(null);
        location.assign(result.url);
        return undefined;
      }
      if (action === 'undo') tabPreview(null);
      while (action === 'undo' && result.undoCount) {
        const previous = result.undoCount;
        result = await send<Status>(command, signal);
        if ((result.undoCount ?? 0) >= previous) throw new Error();
      }
      if (signal.aborted) return undefined;
      setDialog(undefined);
      const sorted =
        result.history?.entries.filter((entry) => !seen.has(entry.id)).length ??
        0;
      const entryId =
        'entry' in options && typeof options.entry === 'string'
          ? options.entry
          : undefined;
      const undoneEntry = entryId
        ? result.history?.entries.find((entry) => entry.id === entryId)
        : undefined;
      const done: Partial<Record<string, string>> = {
        undo: t`Sorting paused and Scope’s changes were undone. Changes you made yourself in Gmail were kept.`,
        disconnect: t`Gmail disconnected. Your mail and CRM sync are unchanged.`,
        undoEntry:
          undoneEntry?.undone === true
            ? result.automatic
              ? t`Undone. Sorting keeps running.`
              : t`Undone in Gmail.`
            : undoneEntry?.undone === false
              ? t`Scope left this message as it was in Gmail.`
              : t`Updated. Load earlier activity to check.`,
        checkNow: result.interrupted
          ? undefined
          : result.retrying
            ? t`Couldn’t check Gmail — retrying automatically`
            : sorted
              ? plural(sorted, {
                  one: 'Sorted # new message',
                  other: 'Sorted # new messages',
                })
              : result.checkedAt === status?.checkedAt
                ? t`Already checked just now.`
                : t`No new mail since the last check.`,
      };
      if (['start', 'confirm', 'incoming'].includes(action))
        done[action] = result.automatic
          ? t`Sorting is on. New mail is checked every five minutes, even with Scope closed.`
          : t`Sorting saved. You can undo it from the account menu.`;
      if (done[action]) setToast(done[action]);
      if (!stay) reset();
      else if (
        !sameSorting(result) ||
        action === 'undoEntry' ||
        action === 'resolve' ||
        (action === 'checkNow' && sorted > 0) ||
        (action !== 'save' && result.revision !== status?.revision)
      )
        invalidatePreview();
      else if (action === 'save' && tab !== 'preview') {
        abortRequest();
        setPreview(undefined);
        bump();
      }
      setStatus(result);
      return result;
    } catch {
      if (signal.aborted) return undefined;
      setDialog(undefined);
      const latest = await load(signal);
      if (signal.aborted) return undefined;
      if (action === 'undo' || !matches(latest)) reset();
      setStatus(latest);
      setNotice(
        t`Could not complete the request. Check the latest status and try again.`,
      );
      return undefined;
    } finally {
      setOp(undefined);
    }
  };
  const refreshHistory = async () => {
    if (busy || live.current.running) return;
    setOp('status');
    setNotice('');
    try {
      await refreshStatus();
    } finally {
      setOp(undefined);
    }
  };
  const retry = () => {
    if (busy || live.current.running) return;
    if (!status?.account) return refreshHistory();
    return openPreview(true, partial);
  };
  const cancelRead = () => {
    abortRequest();
    setPreview('cancelled');
  };
  const showTab = (next: Tab) => {
    if (next === 'preview') {
      if (previewLocked()) return;
      return void openPreview();
    }
    abortRequest();
    if (
      typeof preview === 'object' &&
      preview !== null &&
      (!preview.previewId ||
        (live.current.running ?? running) === 'save' ||
        preview.revision !== status?.revision)
    ) {
      setPreview(undefined);
      bump();
    }
    setTab(next);
  };
  const older = async () => {
    const history = status?.history;
    if (busy || live.current.running || !status || !history?.more) return;
    setOp('history');
    setNotice('');
    const signal = begin();
    try {
      const next = await send<HistoryPage>(
        {
          action: 'history',
          account: status.account,
          connectionId: status.connectionId,
          before: history.entries.at(-1)?.id,
        },
        signal,
      );
      if (!signal.aborted)
        setStatus({
          ...status,
          history: { ...next, entries: [...history.entries, ...next.entries] },
        });
    } catch {
      if (!signal.aborted)
        setNotice(t`Could not load earlier activity. Try again.`);
    } finally {
      setOp(undefined);
    }
  };
  const actions = {
    send,
    run,
    retry,
    partial,
    cancelRead,
    setDialog,
    setNotice,
    setToast,
    setPreviewBlocked,
    sameSorting,
    refreshHistory,
    openPreview,
    showTab,
    older,
  };
  return {
    status,
    busy,
    running,
    notice,
    toast,
    preview,
    previewKey,
    previewBlocked,
    dialog,
    tab,
    ...actions,
  };
};
export type Controls = ReturnType<typeof useMailSorting>;
