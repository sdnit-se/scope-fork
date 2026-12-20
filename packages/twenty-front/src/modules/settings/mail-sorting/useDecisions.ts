import { t } from '@lingui/core/macro';
import { useEffect, useEffectEvent, useState } from 'react';
import { defaultLabels, defaults, descriptions } from './getExampleReview';
import { fromRule, senderKey, withRule } from './mailSortingCopy';
import {
  type Review,
  type Label,
  type Controls,
  type Mail,
  tabPreview,
} from './useMailSorting';

const canArchive = (label: Label) =>
  ['nyhetsbrev', 'aviseringar'].includes(label.key) ||
  !!label.when?.some((rule) => rule.contains.trim());

export const useDecisions = (
  preview: Review | undefined,
  { status, run, send, busy, setToast, sameSorting }: Controls,
) => {
  const initial: Review = preview ?? {
    config: status?.config,
    labels: (status?.config?.labels ?? defaultLabels()).map((label) => ({
      ...label,
      canSkipInbox: canArchive(label),
    })),
    mails: [],
    unasked: [],
  };
  const standard = defaults();
  const own = (key: string) => !Object.hasOwn(standard, key);
  const [updated, setReview] = useState<Review>();
  const review = updated ?? initial;
  const [saved, setSaved] = useState<{ labels: Label[]; revision?: string }>();
  const labels =
    saved?.labels ??
    initial.labels.map(({ key, name, on, action }) => {
      const saved = initial.config?.labels.find((label) => label.key === key);
      if (saved && (saved.on || saved.name !== key)) return saved;
      return { key, name: standard[key]?.name ?? name, on, action };
    });
  const [draft, setDraft] = useState<Label>();
  const [touched, setTouched] = useState(false);
  const [needsDecide, setNeedsDecide] = useState(false);
  const corrections = initial.mails.filter((m) => m.corrected);
  const [changes, setChanges] = useState(corrections);
  const [offer, setOffer] = useState<{
    mailId: string;
    label: Label;
    sender?: string;
    message: string;
    undo?: () => void;
  }>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState<AbortController>();
  useEffect(() => () => pending?.abort(), [pending]);
  const { previewId } = initial;
  const input = { previewId, mails: review.mails.map((m) => m.evidence) };
  const replace = (label: Label) =>
    labels.some((item) => item.key === label.key)
      ? labels.map((item) => (item.key === label.key ? label : item))
      : [...labels, label];
  const current = draft ? replace(draft) : labels;
  let invalid = '';
  if (draft) {
    const { name, key, ask, when } = draft;
    const names = new Set(current.map((l) => l.name.trim().toLowerCase()));
    if (!name.trim() || name.includes('/') || names.size < current.length)
      invalid = t`Give each label a different name without slashes.`;
    else if (own(key) && !ask?.trim() && !when?.some((r) => r.contains.trim()))
      invalid = t`Add a rule or describe what belongs here.`;
    else if (!current.some((label) => label.on))
      invalid = t`Keep at least one label on.`;
  }
  const decide = async (
    next: Label[],
    ask = false,
    save = false,
    immediate = false,
  ) => {
    pending?.abort();
    const request = new AbortController();
    setPending(request);
    setError('');
    const config = { model: initial.config?.model, labels: next };
    try {
      if (!ask && !save && !immediate)
        await new Promise((resolve) => setTimeout(resolve, 240));
      if (request.signal.aborted) return;
      const body = {
        action: 'decide',
        account: status?.account,
        revision: status?.revision,
        ...input,
        config,
        ask,
      };
      const data = await send<Review>(body, request.signal);
      if (request.signal.aborted) return;
      if (
        !save &&
        draft?.action === 'skipInbox' &&
        !data.labels.find((l) => l.key === draft.key)?.canSkipInbox
      )
        setDraft((active) => active && { ...active, action: 'label' });
      if (save) {
        const safeLabels = next.map((label) =>
          label.action === 'skipInbox' &&
          (!canArchive(label) ||
            data.labels.find((item) => item.key === label.key)?.canSkipInbox ===
              false)
            ? { ...label, action: 'label' as const }
            : label,
        );
        const safeConfig = { ...config, labels: safeLabels };
        let revision = initial.revision;
        if (status?.account) {
          const updatedStatus = await run('save', { config: safeConfig });
          if (!updatedStatus) throw new Error();
          revision = updatedStatus.revision;
        }
        setSaved({ labels: safeLabels, revision });
        setDraft(undefined);
        setTouched(false);
        setNeedsDecide(false);
      }
      setReview(data);
      return data;
    } catch {
      if (!request.signal.aborted)
        setError(t`Could not update the preview. Try again.`);
    } finally {
      if (!request.signal.aborted) setPending(undefined);
    }
  };
  const clean = (label: Label) => ({
    ...label,
    name: label.name.trim(),
    when: label.when?.filter((rule) => rule.contains.trim()),
  });
  const change = (patch: Partial<Label>, ask = false) => {
    if (!draft || busy) return;
    const next = { ...draft, ...patch };
    if (!canArchive(next)) next.action = 'label';
    setDraft(next);
    // A new name alone does not change matches unless a prior edit was deferred while unnamed.
    if (
      !preview ||
      (!ask &&
        !needsDecide &&
        Object.keys(patch).every((key) => key === 'name'))
    )
      return;
    const label = clean(next);
    if (!label.name) {
      setNeedsDecide(true);
      pending?.abort();
      setPending(undefined);
      return;
    }
    setNeedsDecide(false);
    setTouched(true);
    void decide(replace(label), ask);
  };
  const close = (save: boolean, remove = false) => {
    if (!draft || busy) return;
    if (!save) {
      setDraft(undefined);
      setNeedsDecide(false);
      if (preview && touched) void decide(labels, false, false, true);
      setTouched(false);
      return;
    }
    const name = draft.name.trim();
    const done = remove ? t`Deleted “${name}”` : t`Saved “${name}”`;
    const next = remove
      ? labels.filter((l) => l.key !== draft.key)
      : replace(clean(draft));
    if (preview)
      return void decide(next, false, true).then((data) => {
        if (data && status?.account) setToast(done);
      });
    void run('save', { config: { ...initial.config, labels: next } }).then(
      (ok) => {
        if (!ok) return;
        setDraft(undefined);
        setToast(done);
      },
    );
  };
  const live = status?.automatic;
  const correct = async (mail: Mail, label: Label) => {
    const { id, labels: previous, fromAddress } = mail;
    const removing = previous.includes(label.key);
    const labels = removing
      ? previous.filter((key) => key !== label.key)
      : own(label.key)
        ? [...previous, label.key]
        : [label.key, ...previous.filter(own)];
    if (live && !(await run('correct', { previewId, id, labels }))) return;
    const row = { ...mail, labels, alreadySorted: live, skipsInbox: false };
    setChanges([row, ...changes.filter((m) => m.id !== id)]);
    const message = live
      ? t`Applied ${label.name} in Gmail. Kept in inbox.`
      : removing
        ? t`Removed ${label.name}`
        : t`Labelled ${label.name}`;
    const undo = () => {
      setChanges(changes);
      setOffer(undefined);
    };
    setOffer({
      mailId: id,
      label,
      sender: previewId && !removing ? senderKey(fromAddress) : undefined,
      message,
      undo: live ? undefined : undo,
    });
    return true;
  };
  const sorted = updated ? initial.mails.filter((m) => m.alreadySorted) : [];
  const recorded = new Map([...sorted, ...changes].map((m) => [m.id, m]));
  const rows = review.mails.map((mail) => {
    const saved = recorded.get(mail.id);
    if (!saved || saved.alreadySorted)
      return { ...(saved ?? mail), corrected: false };
    const labels = saved.labels.filter((key) =>
      current.some((l) => l.key === key && l.on),
    );
    return { ...mail, labels, skipsInbox: false, corrected: true };
  });
  const keep = useEffectEvent(() => {
    if (!initial.readAt || draft || error || pending) return;
    if (!status?.account || !sameSorting(initial, status)) return;
    const revision = saved ? saved.revision : initial.revision;
    if (status.revision !== revision) return;
    const config = saved ? { ...initial.config, labels } : initial.config;
    tabPreview({
      ...initial,
      ...review,
      revision,
      config,
      mails: rows,
    });
  });
  useEffect(() => keep(), [preview, updated, changes, saved]);
  const teach = async () => {
    if (!offer?.sender) return;
    const { mailId, label, sender } = offer;
    setOffer(undefined);
    const next = withRule(labels, label.key, {
      field: 'from',
      contains: fromRule(sender),
    });
    if (next.every((item, index) => item === labels[index])) return;
    const data = await decide(next, false, true);
    if (!data) return;
    const after = new Map(data.mails.map((m) => [m.id, m]));
    const affected = rows.filter(
      (m) =>
        m.inInbox &&
        !m.corrected &&
        !m.alreadySorted &&
        after.get(m.id)?.labels.includes(label.key),
    );
    const matched = affected.filter((m) => !m.labels.includes(label.key));
    const leaving = affected.filter(
      (m) => !m.skipsInbox && after.get(m.id)?.skipsInbox,
    ).length;
    setOffer({
      mailId,
      label,
      message: live
        ? t`New mail from ${sender} gets ${label.name}.`
        : t`${matched.length} labelled ${label.name} · ${leaving} leaving the inbox`,
    });
  };
  const corrected = rows.filter((m) => m.corrected);
  const start = {
    ...input,
    config: { model: initial.config?.model, labels },
    manual: Object.fromEntries(corrected.map((m) => [m.id, m.labels])),
  };
  const editor = {
    draft,
    setDraft: (next?: Label) => {
      if (!next || !busy) setDraft(next);
    },
    change,
    close,
    current,
    invalid,
    error,
  };
  const inbox = { rows, review, correct, offer, setOffer, teach, own };
  return {
    standard,
    ...editor,
    ...inbox,
    start,
    check: () => decide(labels, true),
    existing: labels.some((l) => l.key === draft?.key),
    waiting: !!pending || busy,
    canSkip:
      draft &&
      canArchive(draft) &&
      (!preview ||
        !!review.labels.find((l) => l.key === draft.key)?.canSkipInbox),
    description: draft && descriptions()[draft.key],
  };
};
