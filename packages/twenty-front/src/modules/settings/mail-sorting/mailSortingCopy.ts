import { i18n } from '@lingui/core';
import { t } from '@lingui/core/macro';
import type { ThemeColor } from 'twenty-ui/theme';
import { defaults } from './getExampleReview';
import type { Label, Rule, Why } from './useMailSorting';

const publicMail =
  /^(?:(?:gmail|googlemail|icloud|me|mac|protonmail|aol|mail|zoho|yandex|msn|comcast|hey|tutanota|tuta)\.com|(?:outlook|hotmail|live|yahoo|telia)\.(?:com|se)|gmx\.(?:com|de|net)|yahoo\.co\.uk|(?:bredband|comhem|comcast)\.net|(?:bahnhof|spray)\.se|(?:proton|pm)\.me|fastmail\.(?:com|fm|example))$/i;
const sharedPlatform =
  /(?:^|\.)(?:google|googlegroups|microsoft|apple|amazon|amazonaws|amazonses|github|basecamp|slack|stripe|atlassian|postmarkapp|intercom-mail|zendesk|salesforce|hubspot)\.com$|(?:^|\.)(?:atlassian|sendgrid)\.net$|(?:^|\.)mailgun\.org$/i;
const address = /^[^\s@<>",]+@[^\s@<>",]+\.[^\s@<>",]+$/;

export const senderName = (sender: string) =>
  sender
    .replace(/\s*<[^<>]*>\s*$/, '')
    .replace(/^"(.*)"$/, '$1')
    .trim() || sender;

export const senderAddress = (sender: string) => {
  const trimmed = sender.trim();
  if (trimmed.includes('<') || trimmed.includes('>')) {
    // Strip a leading quoted display name before matching the single trailing <address>.
    const rest = trimmed.replace(/^"(?:[^"\\]|\\.)*"\s*/, '');
    const match = rest.match(/^[^<>",]*<([^<>"]+)>$/);
    const inner = match?.[1].trim() ?? '';
    return address.test(inner) ? inner : undefined;
  }
  return address.test(trimmed) ? trimmed : undefined;
};

// A rule for a whole domain would catch strangers on public mail or unrelated services on shared platforms.
export const senderKey = (from: string) => {
  const host = from.split('@')[1] ?? '';
  return publicMail.test(host) || sharedPlatform.test(host) ? from : host;
};
export const fromRule = (sender: string) =>
  sender.includes('@') ? sender : '@' + sender;

export const labelColor = (key?: string): ThemeColor =>
  (key && defaults()[key]?.color) || 'sky';

export const withRule = (labels: Label[], key: string, rule: Rule) =>
  labels.map((label) =>
    label.key !== key ||
    label.when?.some(
      (when) =>
        when.field === rule.field &&
        when.contains.toLowerCase() === rule.contains.toLowerCase(),
    )
      ? label
      : { ...label, when: [...(label.when ?? []), rule] },
  );

export const ruleText = ({ field, contains }: Rule) =>
  field === 'from'
    ? t`From ${contains}`
    : field === 'to'
      ? t`To ${contains}`
      : t`Subject: ${contains}`;

export const gmailLink = (account: string, threadId: string) =>
  `https://mail.google.com/mail/u/?authuser=${encodeURIComponent(account)}#all/${encodeURIComponent(threadId)}`;

export const clock = (at: string | number) =>
  i18n.date(new Date(at), { timeStyle: 'short', hour12: false });

export const whyLabel = (why: Why, key: string, sender?: string) => {
  const { who, what, by } = why;
  if (by[key] === 'rule') return t`it matches your rule.`;
  if (by[key] === 'ask') return t`it matches your description.`;
  if (!by[key]) return t`you chose this label.`;
  const facts: Record<string, string> = {
    customer: t`a customer wrote to you.`,
    candidate: t`a candidate wrote to you.`,
    broker: t`a broker sent a request.`,
    vendor: t`a supplier wrote to you.`,
    colleague: t`a colleague wrote to you.`,
    service: t`an automatic message from a service.`,
    private: t`a personal contact wrote to you.`,
    stranger: t`this is a new sender.`,
    invoice: t`this concerns a payment.`,
    meeting: t`this concerns a calendar event.`,
    inquiry: t`someone is asking about your services.`,
    assignment: t`someone is looking for a consultant.`,
    profile: t`this concerns a job application.`,
    newsletter: t`a newsletter sent to many people.`,
    notification: t`an automatic message from a service.`,
    pitch: t`someone wants to sell you something.`,
  };
  const contact = sender === 'contact' || sender === 'prospect';
  // What the mail is explains a label better than who sent it; a contact is never called a customer.
  return (
    facts[what ?? ''] ??
    (contact ? t`the sender is a contact in the CRM.` : facts[who ?? '']) ??
    t`the message fits this label.`
  );
};

export const heldReason = (held?: string | null, sender?: string) => {
  const reasons: Record<string, string> = {
    now: t`You may need to see this right away.`,
    asked: t`Someone may be asking you to do something.`,
    money: t`This may concern a payment.`,
    known:
      sender === 'correspondent'
        ? t`You have written to this sender.`
        : t`The sender is in the CRM.`,
    internal: t`This came from your own organisation.`,
    reply: t`Replies stay in the inbox, even when a service delivers them.`,
    starred: t`You starred this message.`,
    unproven: t`Not enough evidence to archive this safely.`,
  };
  return reasons[held ?? ''];
};
