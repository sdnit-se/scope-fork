import { z } from 'zod';
import { websiteSubmission, websiteSubmissionsPage } from './WebsiteSubmission';

const text = z.string();
const id = z.uuid();
const date = z.iso.datetime();
const count = z.number().int().nonnegative();
const fingerprint = text.min(1).max(512);

export const inboxItemKind = z.enum([
  'website_submission',
  'task',
  'deal',
  'mail_sorting',
  'application',
]);
export const inboxView = z.enum(['active', 'snoozed', 'dismissed']);
export const inboxItemKey = text.refine(
  (value) =>
    z
      .tuple([
        z.enum(['form', 'task', 'deal', 'mail-sorting', 'application']),
        id,
      ])
      .safeParse(value.split(':')).success,
);
export const inboxItemSchema = z.strictObject({
  key: inboxItemKey,
  kind: inboxItemKind,
  fingerprint,
  title: text,
  subtitle: text,
  detail: text,
  occurredAt: date,
  dueAt: date.nullable(),
  urgent: z.boolean(),
  unread: z.boolean(),
  snoozedUntil: date.nullable(),
  dismissed: z.boolean(),
  href: text.startsWith('/'),
  submission: websiteSubmission.optional(),
  task: z
    .strictObject({
      id,
      title: text,
      status: text,
      dueAt: date.nullable(),
      personId: id.nullable(),
      personName: text.nullable(),
      companyName: text.nullable(),
    })
    .optional(),
  deal: z
    .strictObject({
      id,
      name: text,
      stage: text,
      closeDate: date,
      companyName: text.nullable(),
    })
    .optional(),
  mailSorting: z
    .strictObject({ account: text, interrupted: z.boolean(), failures: count })
    .optional(),
  application: z
    .strictObject({
      id,
      name: text,
      stage: text,
      nextReviewDate: date.nullable(),
      jobName: text.nullable(),
    })
    .optional(),
});
export const inboxResponseSchema = z.strictObject({
  items: z.array(inboxItemSchema),
  members: websiteSubmissionsPage.shape.members,
  counts: z.strictObject({
    active: count,
    unread: count,
    snoozed: count,
    dismissed: count,
    byKind: z.record(inboxItemKind, count),
  }),
  warnings: z.array(text),
});
export const inboxSummarySchema = z.strictObject({
  unreadCount: count,
  warnings: z.array(text).optional(),
});
export const inboxItemPatchSchema = z
  .strictObject({
    action: z.enum([
      'read',
      'unread',
      'snooze',
      'unsnooze',
      'dismiss',
      'undismiss',
    ]),
    snoozedUntil: date.optional(),
    fingerprint: fingerprint.optional(),
  })
  .refine(
    (value) =>
      (value.action !== 'snooze' || !!value.snoozedUntil) &&
      (value.action !== 'dismiss' || !!value.fingerprint),
  );

export type InboxItemKind = z.infer<typeof inboxItemKind>;
export type InboxView = z.infer<typeof inboxView>;
export type InboxItem = z.infer<typeof inboxItemSchema>;
export type InboxResponse = z.infer<typeof inboxResponseSchema>;
export type InboxSummary = z.infer<typeof inboxSummarySchema>;
export type InboxItemPatch = z.infer<typeof inboxItemPatchSchema>;
