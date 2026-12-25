import { z } from 'zod';

const text = z.string();
const optionalText = text.nullable();
const id = z.uuid();
const optionalId = id.nullable();
const timestamp = z.iso.datetime();
const count = z.number().int().nonnegative();

export const websiteSubmissionCursor = text
  .max(80)
  .refine(
    (value) => z.tuple([timestamp, id]).safeParse(value.split('|')).success,
  );
export const websiteTriageState = z.enum(['open', 'handled', 'spam']);
export const websiteIntakeItem = z.object({
  id,
  submissionId: text,
  sourceFormId: text,
  formId: optionalId,
  personId: optionalId,
  receivedAt: timestamp,
  submittedAt: timestamp,
  state: z.enum(['pending', 'processed', 'held', 'spam']),
  triageState: websiteTriageState,
  reason: optionalText,
  resolution: optionalText,
  outcome: z.record(text, text),
  handledAt: timestamp.nullable(),
  handledBy: optionalId,
  handledByName: optionalText,
  opportunityId: optionalId,
  pageUrl: optionalText,
  name: optionalText,
  email: optionalText,
  company: optionalText,
  phone: optionalText,
  message: optionalText,
  eventName: optionalText,
  newsletterOptIn: z.boolean(),
  fields: z.array(
    z.object({
      name: text,
      value: z.union([text, z.boolean(), z.array(text)]),
    }),
  ),
});
export const websiteIntakePage = z.object({
  submissions: z.array(websiteIntakeItem),
  nextCursor: websiteSubmissionCursor.nullable(),
  counts: z.object({
    open: count,
    handled: count,
    held: count,
    spam: count,
    byForm: z.record(text, count),
    events: z.array(z.object({ name: text, count })),
  }),
});

const form = z.object({
  id,
  name: text,
  kind: optionalText,
  sourceFormId: optionalText,
  followUpOwnerId: optionalId,
});
const member = z.object({
  id,
  name: text,
  email: optionalText,
  avatarUrl: optionalText,
});
export const websiteSubmission = websiteIntakeItem.extend({
  form: form.nullable(),
  person: z
    .object({
      id,
      name: text,
      email: optionalText,
      companyId: optionalId,
      companyName: optionalText,
      contactTypes: z.array(text),
      openOpportunityCount: count.nullable(),
    })
    .nullable(),
  task: z
    .object({
      id,
      status: optionalText,
      dueAt: timestamp.nullable(),
      assigneeId: optionalId,
      assigneeName: optionalText,
    })
    .nullable(),
  opportunity: z.object({ id, name: text, stage: optionalText }).nullable(),
});
export const websiteSubmissionsPage = websiteIntakePage.extend({
  submissions: z.array(websiteSubmission),
  activeForms: z.array(form),
  canUpdateFormOwner: z.boolean(),
  members: z.array(member),
  currentMemberId: id,
});

export type WebsiteIntakeItem = z.infer<typeof websiteIntakeItem>;
export type WebsiteSubmission = z.infer<typeof websiteSubmission>;
export type WebsiteSubmissionsPage = z.infer<typeof websiteSubmissionsPage>;

// The site sends job applications under an identifier that ends so.
export const isCareerForm = (sourceFormId: string | null) =>
  sourceFormId?.endsWith(':career') === true;

export const isInboxForm = ({ kind, sourceFormId }: z.infer<typeof form>) =>
  kind !== null && kind !== 'RECRUITMENT' && !isCareerForm(sourceFormId);
