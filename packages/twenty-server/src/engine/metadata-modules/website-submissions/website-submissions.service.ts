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
import { v5 } from 'uuid';
import { PermissionsException } from 'src/engine/metadata-modules/permissions/permissions.exception';
import { PermissionsService } from 'src/engine/metadata-modules/permissions/permissions.service';
import { getWorkspaceContext } from 'src/engine/twenty-orm/storage/orm-workspace-context.storage';
import { WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { SubmissionCrm } from './submission-crm';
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

  async triage(
    intake: WebsiteIntake,
    id: string,
    patch: Parameters<WebsiteIntake['patch']>[1],
  ) {
    const item = await intake.patch(id, patch);
    return this.withCrm(async (crm) => {
      if (crm.canUpdate('task', 'status')) {
        const tasks = await crm.tasks([item]);
        const status = patch.triageState === 'open' ? 'TODO' : 'DONE';
        for (const task of tasks) {
          if (task.status !== status)
            await crm
              .requireUpdate('task', 'status')
              .update(task.id, { status });
        }
      }
      return { submission: (await crm.enrich([item])).submissions[0] };
    });
  }

  async assign(intake: WebsiteIntake, id: string, assigneeId: string) {
    const item = await intake.find(id);
    if (item.triageState === 'spam') throw new ConflictException();
    await this.withCrm(async (crm) => {
      const tasks = crm.requireUpdate('task', 'assignee', 'status');
      const {
        submissions: [submission],
        members,
      } = await crm.enrich([item]);
      requireMember(members, assigneeId);
      const { task } = submission;
      if (task) {
        const result = await tasks.update(task.id, {
          assigneeId,
          ...(task.status === 'DONE' && { status: 'TODO' }),
        });
        if (!result.affected) throw new ForbiddenException();
        return;
      }
      if (item.personId && !submission.person) throw new ForbiddenException();
      const taskId = v5('task', id);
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
            status: 'TODO',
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
    });
    const updated =
      item.triageState === 'handled'
        ? await intake.patch(id, { triageState: 'open' })
        : item;
    return { submission: (await this.enrich([updated])).submissions[0] };
  }

  async deal(
    intake: WebsiteIntake,
    id: string,
    input: { name?: string; ownerId?: string },
  ) {
    const item = await intake.find(id);
    if (item.triageState === 'spam') throw new ConflictException();
    const opportunityId = item.opportunityId ?? v5('opportunity', id);
    await this.withCrm(async (crm) => {
      const {
        submissions: [submission],
        members,
      } = await crm.enrich([item]);
      if (item.opportunityId) {
        if (!submission.opportunity) throw new ForbiddenException();
        return;
      }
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
    });
    return {
      opportunityId,
      ...(await this.triage(intake, id, {
        triageState: 'handled',
        opportunityId,
      })),
    };
  }

  owner(id: string, followUpOwnerId: string | null) {
    return this.withCrm(async (crm) => {
      const forms = crm.requireUpdate('websiteForm', 'followUpOwner');
      if (followUpOwnerId) requireMember(await crm.members(), followUpOwnerId);
      const result = await forms.update(
        { id, status: 'ACTIVE', definitionSource: 'SITE' },
        { followUpOwnerId },
      );
      if (!result.affected) throw new NotFoundException();
      return { id, followUpOwnerId };
    });
  }
}
