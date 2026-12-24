import { plural, t } from '@lingui/core/macro';
import { useEffect, useRef, useState } from 'react';
import {
  type Change,
  type Kinds,
  type Operations,
  scope,
  sentence,
  useAnswer,
  useFind,
} from 'scope';

import { word } from '~/areas/word';
import { defaultLabels } from './getExampleReview';

export type Label = Operations['sort.preview']['with']['labels'][number];
export type Rule = NonNullable<Label['rules']>[number];
export type Entry = Operations['sort.history']['gives']['entries'][number];
export type Why = NonNullable<Entry['why']>;
type Chosen = Operations['sort.mail']['with']['mails'][number];
export type Decided = Operations['sort.preview']['gives']['mails'][number];
type Saved = Pick<Kinds['label'], (typeof FIELDS)[number]>;

/** A mail in the preview: its head, where it would go, and what somebody has said of it here. */
export type Mail = Decided['evidence']['mail'] &
  Decided['verdict'] &
  Pick<Decided, 'evidence' | 'unasked'> & {
    /** The labels that it has got already. */
    sorted?: string[];
    /** The labels that were chosen by hand. */
    byHand?: string[];
  };

export type Preview = {
  account: string;
  ids: string[];
  own: string[];
  done: Operations['sort.list']['gives']['done'];
  mails: Mail[];
  /** Those that could not be read. */
  unread: number;
  readAt?: number;
};

export type Status = {
  /** Whether there is a connection, and what it may do. */
  connection?: string;
  account?: string;
  changes?: boolean;
  sorts?: boolean;
  checkedAt?: string | null;
  retrying?: boolean;
  stopped?: string | null;
  labels: Label[];
  /** Whether the labels are the person's own, and not only those that everybody begins with. */
  saved: boolean;
  entries: Entry[];
  more: boolean;
  undoable: number;
};

export type Tab = 'activity' | 'labels' | 'preview';
export type Dialog = 'stop' | 'undo' | 'disconnect' | 'reconnect' | 'start';
/** What somebody wants done with their mail when they come back from Google. */
export type Plan = { picks: Chosen[]; leaving: number; future: boolean };

const FIELDS = ['key', 'name', 'on', 'leaves', 'rules', 'asks'] as const;
const FRESH = 600_000;

/**
 * Has some of them done at a time, three times over at once. The model takes a moment for each mail, and an answer has ten seconds.
 * It ends with the first that fails.
 */
export const inParts = async <T>(
  all: T[],
  signal: AbortSignal,
  does: (some: T[]) => Promise<void>,
) => {
  const left = [...all];
  const work = async () => {
    while (left.length > 0 && !signal.aborted) await does(left.splice(0, 4));
  };

  await Promise.all([work(), work(), work()]);
};

/** Something kept in this tab alone, which may be shut off. */
const kept = <T>(key: string) => ({
  get: (): T | undefined => {
    try {
      return JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? undefined;
    } catch {
      return undefined;
    }
  },
  set: (value?: T) => {
    try {
      sessionStorage.removeItem(key);
      if (value) sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Then it is read again the next time.
    }
  },
});
const lastPreview = kept<Preview>('mail-sorting.preview');
const plan = kept<Plan>('mail-sorting.plan');

export const flat = (
  { evidence, verdict, unasked }: Decided,
  sorted?: string[],
): Mail => ({
  ...evidence.mail,
  ...verdict,
  evidence,
  unasked,
  sorted,
  labels: sorted ?? verdict.labels,
  leaves: verdict.leaves && !sorted,
});

const returning = () => {
  const query = new URLSearchParams(location.search);
  const chose = query.get('chose') ?? '';
  const needed = query.get('needed') ?? '';

  switch (query.get('gmail')) {
    case 'failed':
      return t`Could not connect. Choose the same Google account and allow the requested access.`;
    case 'wrong':
      return t`You chose ${chose}, but sorting is set up for ${needed}. Choose ${needed}, or disconnect it first.`;
    case 'cancelled':
      return t`Google connection cancelled. Nothing changed in Gmail.`;
    case 'connected':
      return t`Gmail connected. Nothing has changed yet.`;
    default:
      return '';
  }
};

const labelOf = ({ key, name, on, leaves, rules, asks }: Saved): Label => ({
  key: key ?? '',
  name: name ?? '',
  on: on ?? false,
  leaves: leaves ?? false,
  rules: (rules ?? []) as Rule[],
  asks: asks ?? '',
});

/** All that the page about sorting shows and does. What the server says is always the latest, so nothing is asked for again here. */
export const useMailSorting = () => {
  const connections = useFind('connection', {
    fields: [
      'account',
      'changes',
      'sorts',
      'checked_at',
      'failures',
      'stopped',
      'ended_at',
    ],
    where: {
      all: [
        { field: 'purpose', is: 'sort' },
        { field: 'over_at', empty: true },
      ],
    },
  });
  const rows = useFind('label', { fields: [...FIELDS], limit: 200 });
  const [limit, setLimit] = useState(40);
  const { answer: history, sorry } = useAnswer(
    () => scope.act('sort.history', { limit }).then((one) => one.answer),
    `sort.history ${limit}`,
  );

  const [tab, setTab] = useState<Tab>('activity');
  const [dialog, setDialog] = useState<Dialog>();
  const [running, setRunning] = useState<string>();
  const [notice, setNotice] = useState(returning);
  const [toast, setToast] = useState<string>();
  const [waiting, setWaiting] = useState(plan.get);
  const [preview, setPreview] = useState<Preview>();
  const [reading, setReading] = useState<AbortController>();
  const [trouble, setTrouble] = useState('');
  const [previewBlocked, setPreviewBlocked] = useState(false);
  const alone = useRef(false);

  useEffect(() => () => reading?.abort(), [reading]);
  useEffect(() => {
    const url = new URL(location.href);

    for (const name of ['gmail', 'chose', 'needed']) {
      url.searchParams.delete(name);
    }
    window.history.replaceState(window.history.state, '', url);
  }, []);

  const connection = connections?.[0];
  const defaults = defaultLabels();
  const order = defaults.map(({ key }) => key);
  const place = (key: string) => (order.indexOf(key) + 100) % 100;
  const labels = rows?.length
    ? rows.map(labelOf).toSorted((a, b) => place(a.key) - place(b.key))
    : defaults;
  const status: Status | null | undefined =
    connections && rows && history
      ? {
          connection: connection?.id,
          account: connection?.account ?? undefined,
          changes: connection?.changes ?? false,
          sorts: connection?.sorts ?? false,
          checkedAt: connection?.checked_at,
          retrying: !!connection?.sorts && !!connection.failures,
          // Once Google lets Scope in again, it only has to be turned on.
          stopped: connection?.ended_at
            ? 'access'
            : connection?.stopped === 'access'
              ? null
              : connection?.stopped,
          labels,
          saved: rows.length > 0,
          entries: history.entries,
          more: history.more,
          undoable: history.undoable,
        }
      : sorry
        ? null
        : undefined;
  const account = status?.account;
  const usable = preview?.account === account ? preview : undefined;

  /** Has one thing done at a time, and says what went wrong with it. */
  const run = async (what: string, work: () => Promise<unknown>) => {
    if (alone.current) return false;
    alone.current = true;
    setRunning(what);
    setNotice('');
    try {
      await work();
      setDialog(undefined);

      return true;
    } catch (error) {
      setDialog(undefined);
      setNotice(word(sentence(error)));

      return false;
    } finally {
      alone.current = false;
      setRunning(undefined);
    }
  };

  const connect = (changes = !!status?.changes) =>
    run('connect', async () => {
      const { answer } = await scope.act('gmail.connect', {
        purpose: 'sort',
        changes,
      });

      window.location.assign(answer.url);
    });

  const saveLabels = async (next: Label[]) => {
    const { answer: me } = await scope.act('me', {});
    const old = rows ?? [];
    const changes: Change[] = [
      ...next.flatMap((label): Change[] => {
        const before = old.find(({ key }) => key === label.key);
        const { key, ...set } = { ...label, name: label.name.trim() };

        if (!before) {
          return [
            {
              kind: 'label',
              id: crypto.randomUUID(),
              make: true,
              set: { ...set, key, member: me.member },
            },
          ];
        }

        return JSON.stringify(labelOf(before)) === JSON.stringify(label)
          ? []
          : [{ kind: 'label', id: before.id, set }];
      }),
      ...old
        .filter(({ key }) => !next.some((label) => label.key === key))
        .map(({ id }): Change => ({ kind: 'label', id, trash: true })),
    ];

    if (changes.length > 0) await scope.change(changes);
  };

  const save = (next: Label[]) => run('save', () => saveLabels(next));

  const carryOut = async ({ picks, future }: Plan) => {
    await saveLabels(status?.labels ?? defaults);
    if (picks.length > 0) await scope.act('sort.mail', { mails: picks });
    if (future && !status?.sorts) await scope.act('sort.on', {});
    if (picks.length > 0) clearPreview();
    setTab('activity');
    setToast(
      future
        ? t`Sorting is on. New mail is checked every five minutes, even with Scope closed.`
        : t`Your mail is being labelled. You can undo it from the account menu.`,
    );
  };

  /** Turns sorting on. Google is asked first when it has only let Scope read. */
  const start = async (one: Plan) => {
    if (status?.changes) {
      await run('start', () => carryOut(one));
      plan.set();
      setWaiting(undefined);
    } else {
      plan.set(one);
      await connect(true);
    }
  };

  const forgetPlan = () => {
    plan.set();
    setWaiting(undefined);
    setDialog(undefined);
  };

  const keep = (next: Preview) => {
    setPreview(next);
    if (next.readAt) lastPreview.set(next);
  };

  const clearPreview = () => {
    lastPreview.set();
    reading?.abort();
    setPreview(undefined);
  };

  /** Reads the latest mail a few at a time, and goes on with what is missing after a failure. */
  const read = async (before?: Preview) => {
    if (!account) return;
    reading?.abort();
    const control = new AbortController();
    const { signal } = control;

    setReading(control);
    setTrouble('');
    try {
      let now: Preview;

      if (before) now = { ...before, unread: 0 };
      else {
        setPreview(undefined);
        const { answer } = await scope.act('sort.list', {});

        now = { account, ...answer, mails: [], unread: 0 };
      }
      if (signal.aborted) return;
      setPreview(now);
      const missing = now.ids.filter(
        (id) => !now.mails.some((mail) => mail.id === id),
      );
      await inParts(missing, signal, async (ids) => {
        const { answer } = await scope.act('sort.preview', {
          ids,
          own: now.own,
          labels,
        });

        if (signal.aborted) return;
        const found = answer.mails.map((one) =>
          flat(
            one,
            now.done.find(({ message }) => message === one.evidence.mail.id)
              ?.keys,
          ),
        );

        now = {
          ...now,
          unread: now.unread + answer.unread,
          mails: [...now.mails, ...found].toSorted(
            (a, b) => now.ids.indexOf(a.id) - now.ids.indexOf(b.id),
          ),
        };
        setPreview(now);
      });
      if (!signal.aborted) keep({ ...now, readAt: Date.now() });
    } catch (error) {
      if (!signal.aborted) setTrouble(word(sentence(error)));
    } finally {
      control.abort();
      setReading((now) => (now === control ? undefined : now));
    }
  };

  const showTab = (next: Tab) => {
    setTab(next);
    if (next !== 'preview' || usable || reading) return;
    const saved = lastPreview.get();

    if (
      saved?.account === account &&
      saved?.readAt &&
      Date.now() - saved.readAt < FRESH
    ) {
      setPreview(saved);
    } else void read();
  };

  const before = useRef(0);
  const checkNow = () => {
    before.current = Date.parse(status?.checkedAt ?? '') || 0;

    return run('checkNow', () => scope.act('sort.now', {}));
  };
  const newest = history?.entries.filter(
    ({ at }) => before.current > 0 && Date.parse(at) > before.current,
  ).length;

  // The answer to "Check now" comes by itself, some seconds after the press.
  useEffect(() => {
    const checked = Date.parse(status?.checkedAt ?? '') || 0;

    if (before.current === 0 || checked <= before.current) return;
    before.current = 0;
    setToast(
      newest
        ? plural(newest, {
            one: 'Sorted # new message',
            other: 'Sorted # new messages',
          })
        : t`No new mail since the last check.`,
    );
  }, [status?.checkedAt, newest]);

  const actions = {
    connect: () => connect(),
    start,
    forgetPlan,
    save,
    stop: () => run('stop', () => scope.act('sort.off', {})),
    undoAll: () => run('undo', () => scope.act('sort.undo', {})),
    undo: (sorted: string) =>
      run('undoEntry', () => scope.act('sort.undo', { sorted })),
    settle: (sorted: string, undo: boolean) =>
      run('settle', () => scope.act('sort.settle', { sorted, undo })),
    disconnect: () =>
      run('disconnect', async () => {
        if (!status?.connection) return;
        await scope.act('gmail.disconnect', {
          connection: status.connection,
        });
        clearPreview();
        setToast(t`Gmail disconnected. Your mail is unchanged.`);
      }),
    sortByHand: (message: string, keys: string[]) =>
      run('correct', () =>
        scope.act('sort.mail', { mails: [{ message, labels: keys }] }),
      ),
    checkNow,
    older: () => setLimit((now) => Math.min(now + 40, 500)),
    showTab,
    read,
    keep,
    cancelRead: () => {
      reading?.abort();
      setReading(undefined);
      setTrouble(t`Preview cancelled. Nothing changed in Gmail.`);
    },
    setDialog,
    setNotice,
    setToast,
    setPreviewBlocked,
  };

  return {
    ...actions,
    status,
    plan: status?.changes ? waiting : undefined,
    busy: !!running,
    running,
    notice,
    toast,
    dialog,
    tab,
    preview: usable,
    reading: !!reading,
    trouble,
    previewBlocked,
  };
};
export type Controls = ReturnType<typeof useMailSorting>;
