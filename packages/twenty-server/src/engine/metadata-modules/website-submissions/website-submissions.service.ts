import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  type WebsiteIntakeItem,
  type WebsiteSubmission,
} from 'twenty-shared/types';
import { IsNull } from 'typeorm';
import { v5 } from 'uuid';
import { getWorkspaceAuthContext } from 'src/engine/core-modules/auth/storage/workspace-auth-context.storage';
import { CacheLockService } from 'src/engine/core-modules/cache-lock/cache-lock.service';
import { CacheLockException } from 'src/engine/core-modules/cache-lock/exceptions/cache-lock.exception';
import { PermissionsException } from 'src/engine/metadata-modules/permissions/permissions.exception';
import { PermissionsService } from 'src/engine/metadata-modules/permissions/permissions.service';
import { getWorkspaceContext } from 'src/engine/twenty-orm/storage/orm-workspace-context.storage';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { followUpTaskId, SubmissionCrm } from './submission-crm';
import { type WebsiteIntake } from './website-intake';

const sender = (item: WebsiteSubmission) =>
  item.name || item.email || item.person?.name || item.sourceFormId;
const formName = (item: WebsiteSubmission) =>
  item.form?.name || item.sourceFormId;
const requireMember = (members: { id: string }[], id: string) => {
  if (!members.some((member) => member.id === id))
    throw new ForbiddenException();
};

@Injectable()
export class WebsiteSubmissionsService {
  constructor(
    private readonly orm: WorkspaceOrmManager,
    private readonly permissions: PermissionsService,
    private readonly cacheLockService: CacheLockService,
  ) {}

  private withCrm<TResult>(work: (crm: SubmissionCrm) => Promise<TResult>) {
    return this.orm
      .executeInWorkspaceContext(async () => {
        const { authContext } = getWorkspaceContext();
        if (authContext.type !== 'user') throw new ForbiddenException();
        const { objectsPermissions } =
          await this.permissions.getUserWorkspacePermissions({
            userWorkspaceId: authContext.userWorkspaceId,
            workspaceId: authContext.workspace.id,
          });
        return work(
          new SubmissionCrm(
            this.orm,
            objectsPermissions,
            authContext.workspaceMemberId,
          ),
        );
      })
      .catch((error: unknown) => {
        if (error instanceof PermissionsException)
          throw new ForbiddenException();
        throw error;
      });
  }

  enrich(items: WebsiteIntakeItem[]) {
    return this.withCrm((crm) => crm.enrich(items));
  }

  private async serialize<TResult>(id: string, work: () => Promise<TResult>) {
    const key = `website-submission:${getWorkspaceAuthContext().workspace.id}:${id}`;
    try {
      return await this.cacheLockService.withLock(work, key, {
        ms: 50,
        maxRetries: 200,
        ttl: 15_000,
      });
    } catch (error: unknown) {
      if (error instanceof CacheLockException) throw new ConflictException();
      throw error;
    }
  }

  requeue(intake: WebsiteIntake, id: string) {
    return this.serialize(id, () => intake.requeue(id));
  }

  private async reconcile(crm: SubmissionCrm, item: WebsiteIntakeItem) {
    if (crm.canUpdate('task', 'status')) {
      const tasks = await crm.tasks([item]);
      const openTaskId =
        item.triageState === 'open' ? followUpTaskId(item) : null;
      const pendingTaskId =
        item.state === 'pending' && item.triageState === 'open'
          ? v5('task', item.id)
          : null;
      for (const task of tasks) {
        if (task.id === pendingTaskId) continue;
        const status = task.id === openTaskId ? 'TODO' : 'DONE';
        if (
          task.status === status ||
          (status === 'TODO' && task.status === 'IN_PROGRESS')
        )
          continue;
        const result = await crm
          .requireUpdate('task', 'status')
          .update(task.id, { status });
        if (!result.affected) throw new ForbiddenException();
      }
    }
    return { submission: (await crm.enrich([item])).submissions[0] };
  }

  triage(
    intake: WebsiteIntake,
    id: string,
    patch: Parameters<WebsiteIntake['patch']>[1],
  ) {
    return this.serialize(id, () =>
      this.withCrm(async (crm) =>
        this.reconcile(crm, await intake.patch(id, patch)),
      ),
    );
  }

  private async readySubmission(intake: WebsiteIntake, id: string) {
    const item = await intake.find(id);
    if (item.state === 'pending')
      throw new ConflictException(
        'Submission is still processing. Try again when processing finishes.',
      );
    if (item.triageState === 'spam' || item.state === 'spam')
      throw new ConflictException();
    return item;
  }

  assign(intake: WebsiteIntake, id: string, assigneeId: string) {
    return this.serialize(id, () =>
      this.withCrm(async (crm) => {
        const item = await this.readySubmission(intake, id);
        const tasks = crm.requireUpdate('task', 'assignee', 'status');
        const {
          submissions: [submission],
          members,
        } = await crm.enrich([item]);
        requireMember(members, assigneeId);
        const { task } = submission;
        if (task) {
          const result = await tasks.update(task.id, { assigneeId });
          if (!result.affected) throw new ForbiddenException();
        } else {
          if (item.personId && !submission.person)
            throw new ForbiddenException();
          const taskId = followUpTaskId(item);
          if (!taskId) throw new ConflictException();
          await this.orm.runInWorkspaceTransaction(async (transaction) => {
            await this.orm
              .getRepositoryWithContextPermissions('task', transaction)
              .insert({
                id: taskId,
                title:
                  `Follow up ${formName(submission)}: ${sender(submission)}`.slice(
                    0,
                    250,
                  ),
                status: item.triageState === 'handled' ? 'DONE' : 'TODO',
                assigneeId,
              });
            if (item.personId) {
              crm.requireUpdate('taskTarget');
              await this.orm
                .getRepositoryWithContextPermissions('taskTarget', transaction)
                .insert({
                  id: v5('targetPersonId', taskId),
                  taskId,
                  targetPersonId: item.personId,
                });
            }
          });
        }
        const updated =
          item.triageState === 'handled'
            ? await intake.patch(id, { triageState: 'open' })
            : item;
        return this.reconcile(crm, updated);
      }),
    );
  }

  deal(
    intake: WebsiteIntake,
    id: string,
    input: { name?: string; ownerId?: string },
  ) {
    return this.serialize(id, () =>
      this.withCrm(async (crm) => {
        const item = await this.readySubmission(intake, id);
        const opportunityId = item.opportunityId ?? v5('opportunity', id);
        const {
          submissions: [submission],
          members,
        } = await crm.enrich([item]);
        if (item.opportunityId) {
          if (!submission.opportunity) throw new ForbiddenException();
        } else {
          if (!item.personId) throw new ConflictException();
          if (!submission.person) throw new ForbiddenException();
          const { companyId, companyName } = submission.person;
          const ownerId = input.ownerId ?? crm.currentMemberId;
          requireMember(members, ownerId);
          const deals = crm.requireUpdate('opportunity');
          // A retry after marketing failed must preserve any seller edits to the deal.
          await deals.insert(
            {
              id: opportunityId,
              name:
                input.name ??
                `${companyName || item.company || sender(submission)} – ${formName(submission)}`.slice(
                  0,
                  200,
                ),
              companyId,
              ownerId,
              pointOfContactId: item.personId,
              amount: { amountMicros: null, currencyCode: 'SEK' },
              ...crm.dealFields(),
            },
            { onConflictDoNothing: true },
          );
          const saved = await deals.findOne({
            where: { id: opportunityId },
            select: ['id', 'pointOfContactId'],
          });
          if (saved?.pointOfContactId !== item.personId)
            throw new ConflictException();
        }
        const updated = await intake.patch(id, {
          triageState: 'handled',
          opportunityId,
        });
        return { opportunityId, ...(await this.reconcile(crm, updated)) };
      }),
    );
  }

  owner(id: string, followUpOwnerId: string | null) {
    return this.withCrm(async (crm) => {
      const forms = crm.requireUpdate('websiteForm', 'followUpOwner');
      const form = (await crm.forms([], id)).find(
        (candidate) => candidate.id === id,
      );
      if (!form) throw new NotFoundException();
      if (followUpOwnerId) requireMember(await crm.members(), followUpOwnerId);
      const result = await forms.update(
        {
          id,
          status: 'ACTIVE',
          definitionSource: 'SITE',
          kind: form.kind,
          sourceFormId: form.sourceFormId ?? IsNull(),
        },
        { followUpOwnerId },
      );
      if (!result.affected) throw new NotFoundException();
      return { id, followUpOwnerId };
    });
  }
}
