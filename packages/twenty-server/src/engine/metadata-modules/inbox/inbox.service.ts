import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type Request } from 'express';
import {
  type InboxItemPatch,
  type InboxItemKind,
  type InboxResponse,
  type InboxView,
  type WebsiteIntakeItem,
} from 'twenty-shared/types';
import { In, Repository } from 'typeorm';
import { getWorkspaceAuthContext } from 'src/engine/core-modules/auth/storage/workspace-auth-context.storage';
import { JwtWrapperService } from 'src/engine/core-modules/jwt/services/jwt-wrapper.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import {
  MailSortingStore,
  type MailboxOwner,
} from '../connected-account/mail-sorting/mail-sorting.store';
import { createWebsiteIntake } from '../website-submissions/create-website-intake';
import { type SubmissionCrm } from '../website-submissions/submission-crm';
import { WebsiteSubmissionsService } from '../website-submissions/website-submissions.service';
import {
  applicationSignals,
  dealSignals,
  formSignals,
  taskSignals,
  type Signal,
} from './inbox-signals';

type StateRow = {
  item_key: string;
  read_at: Date | null;
  snoozed_until: Date | null;
  dismissed_at: Date | null;
  dismissed_fingerprint: string | null;
};
type Filters = { view: InboxView; kind?: InboxItemKind };
const missingTable = (error: unknown) => {
  if (!error || typeof error !== 'object') return false;
  if ('code' in error && error.code === '42P01') return true;
  const driver = 'driverError' in error && error.driverError;
  return (
    !!driver &&
    typeof driver === 'object' &&
    'code' in driver &&
    driver.code === '42P01'
  );
};

const owner = () => {
  const auth = getWorkspaceAuthContext();
  if (auth.type !== 'user') throw new ForbiddenException();
  return {
    workspaceId: auth.workspace.id,
    userWorkspaceId: auth.userWorkspaceId,
  };
};

const mergeInbox = (
  signals: Signal[],
  states: Map<string, StateRow>,
  filters: Filters,
  now: number,
  summary: boolean,
) => {
  const counts: InboxResponse['counts'] = {
    active: 0,
    unread: 0,
    snoozed: 0,
    dismissed: 0,
    byKind: {
      website_submission: 0,
      deal: 0,
      task: 0,
      mail_sorting: 0,
      application: 0,
    },
  };
  const items: InboxResponse['items'] = [];
  for (const signal of signals) {
    const state = states.get(signal.key);
    const dismissed =
      !!state?.dismissed_at &&
      state.dismissed_fingerprint === signal.fingerprint;
    const snoozed = state?.snoozed_until ? new Date(state.snoozed_until) : null;
    const snoozedUntil =
      !dismissed && snoozed && snoozed.getTime() > now
        ? snoozed.toISOString()
        : null;
    const view = dismissed ? 'dismissed' : snoozedUntil ? 'snoozed' : 'active';
    const unread = view === 'active' && !state?.read_at;
    counts[view]++;
    if (unread) counts.unread++;
    if (summary || filters.view !== view) continue;
    counts.byKind[signal.kind]++;
    if (!filters.kind || filters.kind === signal.kind)
      items.push({ ...signal, dismissed, snoozedUntil, unread });
  }
  items.sort(
    (left, right) =>
      Number(right.urgent) - Number(left.urgent) ||
      (left.dueAt ?? 'z').localeCompare(right.dueAt ?? 'z') ||
      right.occurredAt.localeCompare(left.occurredAt) ||
      left.key.localeCompare(right.key),
  );
  return { items, counts };
};

@Injectable()
export class InboxService {
  constructor(
    private readonly website: WebsiteSubmissionsService,
    private readonly jwt: JwtWrapperService,
    private readonly sorting: MailSortingStore,
    @InjectRepository(UserWorkspaceEntity)
    private readonly members: Repository<UserWorkspaceEntity>,
  ) {}

  private async forms(
    request: Request,
    crm: SubmissionCrm,
    now: number,
    summary: boolean,
  ) {
    if (!crm.readable('websiteForm', 'kind'))
      return { signals: [], members: [], warnings: [] };
    const items = new Map<string, WebsiteIntakeItem>();
    try {
      const intake = await createWebsiteIntake(
        request,
        this.jwt,
        AbortSignal.timeout(3500),
      );
      const collect = async (view: 'open' | 'all') => {
        let cursor: string | undefined;
        do {
          const page = await intake.list({
            view,
            limit: 100,
            cursor,
            ...(view === 'all' && { state: 'held' }),
          });
          for (const submission of page.submissions)
            items.set(submission.id, submission);
          if (page.nextCursor && page.nextCursor === cursor) throw new Error();
          cursor = page.nextCursor ?? undefined;
        } while (cursor);
      };
      await Promise.all([collect('open'), collect('all')]);
    } catch {
      return { signals: [], members: [], warnings: ['forms_unavailable'] };
    }
    if (!items.size) return { signals: [], members: [], warnings: [] };
    const { submissions, members } = await crm.enrich(
      [...items.values()],
      summary,
    );
    return {
      signals: formSignals(crm, submissions, now),
      members,
      warnings: [],
    };
  }

  private async mail(
    { workspaceId, userWorkspaceId }: MailboxOwner,
    now: number,
  ): Promise<Signal[]> {
    try {
      const connection = await this.sorting.load(
        await this.sorting.owner(workspaceId, userWorkspaceId),
      );
      if (!connection) return [];
      const {
        account,
        interrupted = false,
        failures = 0,
        attemptedAt,
        checkedAt,
      } = connection;
      if (!interrupted && failures < 3) return [];
      return [
        {
          key: 'mail-sorting:' + userWorkspaceId,
          kind: 'mail_sorting',
          fingerprint: [
            interrupted,
            checkedAt,
            interrupted ? attemptedAt : null,
            connection.revision,
          ].join('|'),
          title: account,
          subtitle: '',
          detail: '',
          occurredAt: new Date(attemptedAt ?? checkedAt ?? now).toISOString(),
          dueAt: null,
          urgent: true,
          href: '/settings/mail-sorting',
          mailSorting: { account, interrupted, failures },
        },
      ];
    } catch (error) {
      if (error instanceof ForbiddenException || missingTable(error)) return [];
      throw error;
    }
  }

  list(
    request: Request,
    filters: Filters,
    summary = false,
  ): Promise<InboxResponse> {
    const identity = owner();
    const now = Date.now();
    return this.website.withCrm(async (crm) => {
      const states = new Map<string, StateRow>();
      const snoozedTasks = new Set<string>();
      const snoozedApplications = new Set<string>();
      const warnings: string[] = [];
      try {
        const rows = await this.members.sql<StateRow[]>`
          SELECT item_key, read_at, snoozed_until, dismissed_at, dismissed_fingerprint
          FROM scope.inbox_state
          WHERE workspace_id = ${identity.workspaceId} AND member_id = ${identity.userWorkspaceId}
        `;
        for (const row of rows) {
          states.set(row.item_key, row);
          // Expired snoozes and explicit dismissals must still qualify for classification.
          if (!row.snoozed_until && !row.dismissed_at) continue;
          const [kind, id] = row.item_key.split(':');
          if (kind === 'task') snoozedTasks.add(id);
          if (kind === 'application') snoozedApplications.add(id);
        }
      } catch (error) {
        if (!missingTable(error)) throw error;
        warnings.push('inbox_state_unavailable');
      }
      const [forms, tasks, deals, mail, applications] = await Promise.all([
        this.forms(request, crm, now, summary),
        taskSignals(crm, now, summary, snoozedTasks),
        dealSignals(crm, now, summary),
        this.mail(identity, now),
        applicationSignals(crm, now, summary, snoozedApplications),
      ]);
      const linked = new Set(
        forms.signals.map((row) => row.submission?.task?.id),
      );
      const signals = [
        ...forms.signals,
        ...tasks.filter((row) => !linked.has(row.task?.id)),
        ...deals,
        ...mail,
        ...applications,
      ];
      return {
        ...mergeInbox(signals, states, filters, now, summary),
        members: forms.members,
        warnings: [...forms.warnings, ...warnings],
      };
    });
  }

  async patch(key: string, patch: InboxItemPatch) {
    const { workspaceId, userWorkspaceId } = owner();
    const { action, fingerprint, snoozedUntil } = patch;
    const changeRead = action === 'read' || action === 'unread';
    const preserveActive = action === 'unsnooze' || action === 'undismiss';
    const changeSnooze =
      action === 'snooze' ||
      action === 'unsnooze' ||
      action === 'dismiss' ||
      action === 'undismiss';
    const changeDismissal =
      action === 'dismiss' || action === 'undismiss' || action === 'snooze';
    try {
      await this.members.sql`
        INSERT INTO scope.inbox_state AS current_state
          (workspace_id, member_id, item_key, read_at, snoozed_until, dismissed_at, dismissed_fingerprint)
        VALUES (
          ${workspaceId}, ${userWorkspaceId}, ${key},
          CASE WHEN ${action === 'read'} THEN now() END,
          CASE
            WHEN ${action === 'snooze'} THEN CAST(${action === 'snooze' ? snoozedUntil : null} AS timestamptz)
            WHEN ${preserveActive} THEN now() - interval '1 second'
            ELSE NULL
          END,
          CASE WHEN ${action === 'dismiss'} THEN now() END,
          ${action === 'dismiss' ? fingerprint : null}
        )
        ON CONFLICT (workspace_id, member_id, item_key) DO UPDATE SET
          read_at = CASE WHEN ${changeRead} THEN excluded.read_at ELSE current_state.read_at END,
          snoozed_until = CASE
            WHEN ${action === 'undismiss'} THEN coalesce(current_state.snoozed_until, excluded.snoozed_until)
            WHEN ${changeSnooze} THEN excluded.snoozed_until
            ELSE current_state.snoozed_until
          END,
          dismissed_at = CASE WHEN ${changeDismissal} THEN excluded.dismissed_at ELSE current_state.dismissed_at END,
          dismissed_fingerprint = CASE WHEN ${changeDismissal} THEN excluded.dismissed_fingerprint ELSE current_state.dismissed_fingerprint END,
          updated_at = now()
      `;
    } catch (error) {
      if (missingTable(error)) throw new ServiceUnavailableException();
      throw error;
    }
  }

  complete(id: string) {
    return this.website.withCrm(async (crm) => {
      if (!crm.readable('task', 'assignee')) throw new ForbiddenException();
      const repository = crm.requireUpdate('task', 'status');
      const where = {
        id,
        assigneeId: crm.currentMemberId,
        status: In(['TODO', 'IN_PROGRESS']),
      };
      const task = await repository.findOne({ where, select: ['id'] });
      if (!task) throw new NotFoundException();
      const result = await repository.update(where, { status: 'DONE' });
      if (!result.affected) throw new ForbiddenException();
    });
  }
}
