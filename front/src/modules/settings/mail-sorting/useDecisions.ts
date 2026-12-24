import { t } from '@lingui/core/macro';
import { useEffect, useState } from 'react';
import { scope, sentence } from 'scope';

import { word } from '~/areas/word';
import { defaults, descriptions } from './getExampleReview';
import { fromRule, senderKey, withRule } from './mailSortingCopy';
import {
  type Controls,
  type Decided,
  flat,
  inParts,
  type Label,
  type Mail,
  type Preview,
} from './useMailSorting';

const mayLeave = (label: Label) =>
  ['nyhetsbrev', 'aviseringar'].includes(label.key) ||
  !!label.rules?.some((rule) => rule.contains.trim());

const clean = (label: Label): Label => ({
  ...label,
  name: label.name.trim(),
  rules: label.rules?.filter((rule) => rule.contains.trim()),
});

/** Labels as they are being edited, and what the mail in the preview gets with them. Without a preview only the labels. */
export const useDecisions = (
  shown: { labels: Label[]; mails: Mail[] },
  preview: Preview | undefined,
  { status, busy, save, sortByHand, keep, setToast }: Controls,
) => {
  const { labels } = shown;
  const [draft, setDraft] = useState<Label>();
  /** What the mail gets with the draft, until that is saved or put away. */
  const [tried, setTried] = useState<Mail[]>();
  const [offer, setOffer] = useState<{
    mail: string;
    label: Label;
    sender?: string;
    message: string;
    undo?: () => void;
  }>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState<AbortController>();
  useEffect(() => () => pending?.abort(), [pending]);

  const standard = defaults();
  const own = (key: string) => !Object.hasOwn(standard, key);
  const replace = (label: Label) =>
    labels.some((item) => item.key === label.key)
      ? labels.map((item) => (item.key === label.key ? label : item))
      : [...labels, label];
  const current = draft ? replace(draft) : labels;

  let invalid = '';
  if (draft) {
    const names = new Set(current.map((l) => l.name.trim().toLowerCase()));

    if (
      !draft.name.trim() ||
      draft.name.includes('/') ||
      names.size < current.length
    )
      invalid = t`Give each label a different name without slashes.`;
    else if (
      own(draft.key) &&
      !draft.asks?.trim() &&
      !draft.rules?.some((rule) => rule.contains.trim())
    )
      invalid = t`Add a rule or describe what belongs here.`;
    else if (!current.some((label) => label.on))
      invalid = t`Keep at least one label on.`;
  }

  const mails = tried ?? shown.mails;
  const rows = mails.map((mail): Mail => {
    if (!mail.byHand || mail.sorted) return mail;
    const labels = mail.byHand.filter((key) =>
      current.some((label) => label.key === key && label.on),
    );

    return { ...mail, labels, leaves: false };
  });

  /** What the mail gets with other labels. With `ask` the model reads it once more, for what it has not been asked. */
  const decide = async (next: Label[], ask = false) => {
    pending?.abort();
    const control = new AbortController();

    setPending(control);
    setError('');
    try {
      // While somebody types, only the last is worth asking for.
      if (!ask) await new Promise((done) => setTimeout(done, 240));
      if (control.signal.aborted) return undefined;
      const evidence = mails.map((mail) => mail.evidence);
      const found: Decided[] = [];
      const decided = async (some: typeof evidence) => {
        const { answer } = await scope.act('sort.decide', {
          mails: some,
          labels: next,
          ask,
        });

        found.push(...answer.mails);
      };

      if (ask) await inParts(evidence, control.signal, decided);
      else await decided(evidence);
      if (control.signal.aborted) return undefined;

      return mails.flatMap((mail): Mail[] => {
        const one = found.find(({ evidence }) => evidence.mail.id === mail.id);

        return one ? [{ ...flat(one, mail.sorted), byHand: mail.byHand }] : [];
      });
    } catch (problem) {
      if (!control.signal.aborted) setError(word(sentence(problem)));

      return undefined;
    } finally {
      if (!control.signal.aborted) setPending(undefined);
    }
  };

  const change = (patch: Partial<Label>, ask = false) => {
    if (!draft || busy) return;
    const next = { ...draft, ...patch };

    if (!mayLeave(next)) next.leaves = false;
    setDraft(next);
    if (!preview || !next.name.trim()) return;
    void decide(replace(clean(next)), ask).then(
      (found) => found && setTried(found),
    );
  };

  /** Saves the labels, and what the mail in the preview gets with them. */
  const settle = async (next: Label[]) => {
    const found = preview && (await decide(next));

    if ((preview && !found) || !(await save(next))) return undefined;
    if (preview && found) keep({ ...preview, mails: found });
    setTried(undefined);

    return found ?? [];
  };

  const close = async (saves: boolean, remove = false) => {
    if (!draft || busy) return;
    if (saves) {
      const name = draft.name.trim();
      const next = remove
        ? labels.filter((label) => label.key !== draft.key)
        : replace(clean(draft));

      if (!(await settle(next))) return;
      setToast(remove ? t`Deleted “${name}”` : t`Saved “${name}”`);
    }
    pending?.abort();
    setPending(undefined);
    setTried(undefined);
    setDraft(undefined);
  };

  const live = status?.sorts;
  const correct = async (mail: Mail, label: Label) => {
    if (!preview) return false;
    const removing = mail.labels.includes(label.key);
    const keys = removing
      ? mail.labels.filter((key) => key !== label.key)
      : own(label.key)
        ? [...mail.labels, label.key]
        : [label.key, ...mail.labels.filter(own)];

    if (live && !(await sortByHand(mail.id, keys))) return false;
    const before = preview.mails;

    keep({
      ...preview,
      mails: before.map((one) =>
        one.id === mail.id
          ? {
              ...one,
              labels: keys,
              leaves: false,
              byHand: keys,
              sorted: live ? keys : undefined,
            }
          : one,
      ),
    });
    setOffer({
      mail: mail.id,
      label,
      sender: removing ? undefined : senderKey(mail.from.address),
      message: live
        ? t`Applied ${label.name} in Gmail. Kept in inbox.`
        : removing
          ? t`Removed ${label.name}`
          : t`Labelled ${label.name}`,
      undo: live
        ? undefined
        : () => {
            keep({ ...preview, mails: before });
            setOffer(undefined);
          },
    });

    return true;
  };

  /** Has mail from the same sender get the label from now on. */
  const teach = async () => {
    if (!offer?.sender) return;
    const { mail, label, sender } = offer;

    setOffer(undefined);
    const next = withRule(labels, label.key, {
      field: 'from',
      contains: fromRule(sender),
    });

    if (next.every((item, index) => item === labels[index])) return;
    const found = await settle(next);

    if (!found) return;
    const newly = found.filter(
      (one) =>
        one.inbox &&
        !one.byHand &&
        !one.sorted &&
        one.labels.includes(label.key),
    );
    const was = (id: string) => rows.find((one) => one.id === id);
    const labelled = newly.filter(
      ({ id }) => !was(id)?.labels.includes(label.key),
    ).length;
    const leaving = newly.filter(
      ({ id, leaves }) => leaves && !was(id)?.leaves,
    ).length;

    setOffer({
      mail,
      label,
      message: live
        ? t`New mail from ${sender} gets ${label.name}.`
        : t`${labelled} labelled ${label.name} · ${leaving} leaving the inbox`,
    });
  };

  return {
    standard,
    own,
    draft,
    setDraft: (next?: Label) => {
      if (!next || !busy) setDraft(next);
    },
    change,
    close,
    current,
    invalid,
    error,
    rows,
    /** The labels whose words the model has not been asked about for all of the mail. */
    unasked: [...new Set(rows.flatMap((mail) => mail.unasked))],
    correct,
    offer,
    setOffer,
    teach,
    check: async () => {
      const found = await decide(current, true);

      if (!found) return;
      if (draft) setTried(found);
      else if (preview) keep({ ...preview, mails: found });
    },
    existing: labels.some((label) => label.key === draft?.key),
    waiting: !!pending || busy,
    canLeave: draft && mayLeave(draft),
    description: draft && descriptions()[draft.key],
  };
};
