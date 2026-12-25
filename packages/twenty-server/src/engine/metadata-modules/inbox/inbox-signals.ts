import {
  type InboxItem,
  isCareerForm,
  isInboxForm,
  type WebsiteSubmission,
} from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';
import { In, LessThan, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import {
  CLOSED_STAGES,
  type SubmissionCrm,
} from '../website-submissions/submission-crm';

export type Signal = Omit<InboxItem, 'unread' | 'dismissed' | 'snoozedUntil'>;
type Timestamp = Date | string;
type Task = {
  id: string;
  title?: string;
  status: string;
  dueAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  assigneeId: string;
};
type Target = {
  id: string;
  taskId: string;
  targetCompanyId?: string;
  targetPersonId?: string;
};
type Person = {
  id: string;
  name?: { firstName: string; lastName: string };
  companyId?: string;
};
type Deal = {
  id: string;
  name?: string;
  companyId?: string;
  stage?: string;
  salesStage?: string;
  engagementType?: string;
  closeDate: Timestamp;
  ownerId: string;
};
type Application = {
  id: string;
  name?: string;
  stage: string;
  nextReviewAt?: Timestamp;
  nextReviewDate?: Timestamp;
  createdAt?: Timestamp;
  ownerId?: string;
  jobName?: string;
  recruitingJobId?: string;
  jobId?: string;
};

const DAY = 86_400_000;
const iso = (value?: Timestamp) =>
  value ? new Date(value).toISOString() : null;
const index = <TRecord extends { id: string }>(records: TRecord[]) =>
  new Map(records.map((row) => [row.id, row]));
const names = async (
  crm: SubmissionCrm,
  object: string,
  ids: (string | undefined)[],
) => {
  const keys = ids.filter(isDefined);
  return index(
    keys.length
      ? await crm.read<{ id: string; name?: string }>(object, ['name'], {
          id: In(keys),
        })
      : [],
  );
};

export const formSignals = (
  crm: SubmissionCrm,
  submissions: WebsiteSubmission[],
  now: number,
): Signal[] =>
  submissions.flatMap((submission) => {
    const { task, form, sourceFormId } = submission;
    if (
      !form ||
      !isInboxForm(form) ||
      isCareerForm(sourceFormId) ||
      submission.state === 'spam' ||
      submission.triageState !== 'open'
    )
      return [];
    if (
      !crm.readable('task', 'assignee') ||
      (task?.assigneeId ?? form.followUpOwnerId) !== crm.currentMemberId
    )
      return [];
    const dueAt = task?.dueAt ?? null;
    return [
      {
        key: 'form:' + submission.id,
        kind: 'website_submission',
        fingerprint: [submission.state, task?.id, dueAt, task?.status].join(
          '|',
        ),
        title:
          submission.name ||
          submission.email ||
          submission.person?.name ||
          sourceFormId,
        subtitle: form.name || sourceFormId,
        detail: submission.company ?? '',
        occurredAt: submission.receivedAt,
        dueAt,
        urgent:
          submission.state === 'held' || (!!dueAt && Date.parse(dueAt) < now),
        href: '/forms/' + submission.id,
        submission,
      },
    ];
  });

const taskLinks = async (crm: SubmissionCrm, tasks: Task[]) => {
  const targets =
    tasks.length && crm.readable('taskTarget', 'task')
      ? await crm.read<Target>(
          'taskTarget',
          ['taskId', 'targetPersonId', 'targetCompanyId'],
          { taskId: In(tasks.map((task) => task.id)) },
        )
      : [];
  const personIds = targets
    .map((target) => target.targetPersonId)
    .filter(isDefined);
  const people = index(
    personIds.length
      ? await crm.read<Person>('person', ['name', 'companyId'], {
          id: In(personIds),
        })
      : [],
  );
  const companies = await names(crm, 'company', [
    ...targets.map((target) => target.targetCompanyId),
    ...Array.from(people.values(), (person) => person.companyId),
  ]);
  const links = new Map<
    string,
    Pick<
      NonNullable<InboxItem['task']>,
      'personId' | 'personName' | 'companyName'
    >
  >();
  for (const target of targets) {
    const previous = links.get(target.taskId);
    const person = people.get(target.targetPersonId ?? '');
    const company = companies.get(
      target.targetCompanyId ?? person?.companyId ?? '',
    );
    links.set(target.taskId, {
      personId: previous?.personId ?? person?.id ?? null,
      personName:
        previous?.personName ??
        ([person?.name?.firstName, person?.name?.lastName]
          .filter(Boolean)
          .join(' ') ||
          null),
      companyName: previous?.companyName ?? (company?.name || null),
    });
  }
  return links;
};

export const taskSignals = async (
  crm: SubmissionCrm,
  now: number,
  summary: boolean,
  snoozedIds: ReadonlySet<string>,
): Promise<Signal[]> => {
  if (!crm.readable('task', 'status') || !crm.readable('task', 'assignee'))
    return [];
  const assigned = {
    assigneeId: crm.currentMemberId,
    status: In(['TODO', 'IN_PROGRESS']),
  };
  const conditions = [];
  for (const field of ['dueAt', 'createdAt', 'updatedAt']) {
    if (!crm.readable('task', field)) continue;
    conditions.push({
      ...assigned,
      [field]:
        field === 'dueAt'
          ? LessThanOrEqual(new Date(now + 2 * DAY))
          : MoreThanOrEqual(new Date(now - 7 * DAY)),
    });
  }
  if (snoozedIds.size)
    conditions.push({ ...assigned, id: In([...snoozedIds]) });
  if (!conditions.length) return [];
  const tasks = await crm.read<Task>(
    'task',
    ['assigneeId', 'status', 'title', 'dueAt', 'createdAt', 'updatedAt'],
    conditions,
  );
  const links = await taskLinks(crm, summary ? [] : tasks);
  return tasks.flatMap((row) => {
    const { id, status } = row;
    if (
      row.assigneeId !== crm.currentMemberId ||
      !['TODO', 'IN_PROGRESS'].includes(status)
    )
      return [];
    const dueAt = iso(row.dueAt);
    const recent = [iso(row.createdAt), iso(row.updatedAt)]
      .filter(isDefined)
      .sort()
      .pop();
    if (
      !snoozedIds.has(id) &&
      (!dueAt || Date.parse(dueAt) > now + 2 * DAY) &&
      (!recent || Date.parse(recent) < now - 7 * DAY)
    )
      return [];
    const title = row.title ?? '';
    const contact = links.get(id) ?? {
      personId: null,
      personName: null,
      companyName: null,
    };
    return [
      {
        key: 'task:' + id,
        kind: 'task',
        fingerprint: [status, dueAt].join('|'),
        title,
        subtitle: [contact.personName, contact.companyName]
          .filter(Boolean)
          .join(' · '),
        detail: status,
        occurredAt: recent ?? dueAt ?? new Date(now).toISOString(),
        dueAt,
        urgent: !!dueAt && Date.parse(dueAt) < now,
        href: '/object/task/' + id,
        task: { id, title, status, dueAt, ...contact },
      },
    ];
  });
};

export const dealSignals = async (
  crm: SubmissionCrm,
  now: number,
  summary: boolean,
): Promise<Signal[]> => {
  const object = 'opportunity';
  const stageField = crm.fieldId(object, 'salesStage') ? 'salesStage' : 'stage';
  const engagement = crm.fieldId(object, 'engagementType')
    ? ['engagementType']
    : [];
  if (
    !crm.fieldId(object, 'owner') ||
    !['owner', 'closeDate', stageField, ...engagement].every((field) =>
      crm.readable(object, field),
    )
  )
    return [];
  const rows = await crm.read<Deal>(
    object,
    ['name', 'ownerId', 'closeDate', stageField, 'companyId', ...engagement],
    { ownerId: crm.currentMemberId, closeDate: LessThan(new Date(now)) },
  );
  const companies = await names(
    crm,
    'company',
    summary ? [] : rows.map((row) => row.companyId),
  );
  return rows.flatMap((row) => {
    const { id } = row;
    const stage = row[stageField];
    const closeDate = iso(row.closeDate);
    if (
      row.ownerId !== crm.currentMemberId ||
      row.engagementType === 'RECRUITMENT' ||
      !stage ||
      CLOSED_STAGES.has(stage) ||
      !closeDate ||
      Date.parse(closeDate) >= now
    )
      return [];
    const companyName = companies.get(row.companyId ?? '')?.name || null;
    const name = row.name ?? '';
    return [
      {
        key: 'deal:' + id,
        kind: 'deal',
        fingerprint: [stage, closeDate].join('|'),
        title: name,
        subtitle: companyName ?? '',
        detail: stage,
        occurredAt: closeDate,
        dueAt: closeDate,
        urgent: true,
        href: '/object/opportunity/' + id,
        deal: { id, name, stage, closeDate, companyName },
      },
    ];
  });
};

const INACTIVE_STAGES = new Set([
  'REJECTED',
  'WITHDRAWN',
  'HIRED',
  'LOST',
  'CLOSED',
  'ARCHIVED',
  'DECLINED',
  'CANCELLED',
]);
export const applicationSignals = async (
  crm: SubmissionCrm,
  now: number,
  summary: boolean,
  snoozedIds: ReadonlySet<string>,
): Promise<Signal[]> => {
  const object = 'jobApplication';
  const ownerField = crm.fieldId(object, 'ownerId') ? 'ownerId' : 'owner';
  const owned = !!crm.fieldId(object, ownerField);
  if (
    !crm.fieldId(object, 'stage') ||
    !crm.readable(object, 'stage') ||
    (owned && !crm.readable(object, ownerField))
  )
    return [];
  const reviewField = crm.fieldId(object, 'nextReviewAt')
    ? 'nextReviewAt'
    : crm.fieldId(object, 'nextReviewDate')
      ? 'nextReviewDate'
      : null;
  const job = crm.fieldId(object, 'recruitingJob')
    ? {
        column: 'recruitingJobId' as const,
        object: 'recruitingJob',
      }
    : crm.fieldId(object, 'job')
      ? { column: 'jobId' as const, object: 'job' }
      : null;
  const fields = ['name', 'stage', 'createdAt', 'jobName'].filter((field) =>
    crm.fieldId(object, field),
  );
  if (reviewField) fields.push(reviewField);
  if (owned) fields.push('ownerId');
  if (job) fields.push(job.column);
  const assigned = owned ? { ownerId: crm.currentMemberId } : {};
  const conditions = [];
  if (reviewField && crm.readable(object, reviewField))
    conditions.push({
      ...assigned,
      [reviewField]: LessThanOrEqual(new Date(now + 2 * DAY)),
    });
  if (fields.includes('createdAt') && crm.readable(object, 'createdAt'))
    conditions.push({
      ...assigned,
      stage: 'APPLICATION',
      createdAt: MoreThanOrEqual(new Date(now - 7 * DAY)),
    });
  if (snoozedIds.size)
    conditions.push({ ...assigned, id: In([...snoozedIds]) });
  if (!conditions.length) return [];
  const rows = await crm.read<Application>(object, fields, conditions);
  const jobs = job
    ? await names(
        crm,
        job.object,
        summary ? [] : rows.map((row) => row[job.column]),
      )
    : new Map<string, { id: string; name?: string }>();
  return rows.flatMap((row) => {
    const { id, stage } = row;
    if (
      !stage ||
      INACTIVE_STAGES.has(stage) ||
      (owned && row.ownerId !== crm.currentMemberId)
    )
      return [];
    const dueAt = iso(reviewField ? row[reviewField] : undefined);
    const createdAt = iso(row.createdAt);
    if (
      !snoozedIds.has(id) &&
      (!dueAt || Date.parse(dueAt) > now + 2 * DAY) &&
      !(
        stage === 'APPLICATION' &&
        createdAt &&
        Date.parse(createdAt) >= now - 7 * DAY
      )
    )
      return [];
    const name = row.name ?? '';
    const jobName =
      row.jobName ||
      (job ? jobs.get(row[job.column] ?? '')?.name : null) ||
      null;
    return [
      {
        key: 'application:' + id,
        kind: 'application',
        fingerprint: [stage, dueAt].join('|'),
        title: name,
        subtitle: jobName ?? '',
        detail: stage,
        occurredAt: createdAt ?? dueAt ?? new Date(now).toISOString(),
        dueAt,
        urgent: !!dueAt && Date.parse(dueAt) < now,
        href: '/object/jobApplication/' + id,
        application: { id, name, stage, nextReviewDate: dueAt, jobName },
      },
    ];
  });
};
