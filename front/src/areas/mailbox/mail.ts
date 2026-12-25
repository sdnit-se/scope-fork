import { i18n } from '@lingui/core';
import { type Row } from 'scope';

export type Thread = Row<
  'thread',
  'subject' | 'state' | 'who' | 'address' | 'person' | 'words' | 'latest'
>;

export const views = {
  needs_reply: ['needs_reply'],
  all: undefined,
  sent: ['replied', 'sending', 'unsure'],
  done: ['done'],
};
export type View = keyof typeof views;
export const isView = (text: string | null): text is View =>
  text !== null && text in views;

/** `Kim Lund <kim@example.com>`, or the address alone. */
export const written = (address: string, name?: string | null) =>
  name && name !== address ? `${name} <${address}>` : address;

/** The time when that is today, and else the day, with its year when that is over. */
export const clock = (at: string) => {
  const [date, now] = [new Date(at), new Date()];
  return date.toDateString() === now.toDateString()
    ? date.toLocaleTimeString(i18n.locale, {
        hour: '2-digit',
        minute: '2-digit',
      })
    : date.toLocaleDateString(i18n.locale, {
        day: 'numeric',
        month: 'short',
        year:
          date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
      });
};

/** A day and a time as the reader writes them. */
export const moment = (at: string) =>
  new Date(at).toLocaleString(i18n.locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

/** Where a colleague's own copy is found, for those who are in the group. An id that was made here is known to nobody else. */
export const inGmail = (id: string, me: string) =>
  id.startsWith('sha256:')
    ? undefined
    : `https://mail.google.com/mail/?authuser=${encodeURIComponent(me)}#search/${encodeURIComponent(`rfc822msgid:${id}`)}`;
