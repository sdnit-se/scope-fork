import { ForbiddenException } from '@nestjs/common';
import {
  compositeTypeDefinitions,
  isInboxForm,
  type ObjectsPermissions,
  type WebsiteIntakeItem,
  type WebsiteSubmissionsPage,
  type WebsiteSubmission,
} from 'twenty-shared/types';
import { isDefined, isMorphRelationHead } from 'twenty-shared/utils';
import { In } from 'typeorm';
import { v5 } from 'uuid';
import { computeCompositeColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-column-name.util';
import { isCompositeFieldMetadataType } from 'src/engine/metadata-modules/field-metadata/utils/is-composite-field-metadata-type.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { getWorkspaceContext } from 'src/engine/twenty-orm/storage/orm-workspace-context.storage';
import { type WorkspaceOrmManager } from 'src/engine/twenty-orm/workspace-orm.manager';
import { type WorkspaceFindOptions } from 'src/engine/twenty-orm/query-builder/utils/apply-find-options.util';

type Form = WebsiteSubmissionsPage['activeForms'][number] & {
  definitionSource: string;
  status: string;
};
type Name = { firstName: string; lastName: string };
type Member = {
  id: string;
  name: Name;
  userEmail: string | null;
  avatarUrl: string | null;
};
type Person = {
  id: string;
  name: Name;
  emails: { primaryEmail: string } | null;
  companyId: string | null;
  contactTypes?: string[];
};
type Task = {
  id: string;
  status: string | null;
  dueAt: Date | string | null;
  assigneeId: string | null;
};
type Deal = {
  id: string;
  name: string;
  pointOfContactId: string | null;
  stage: string | null;
  salesStage?: string | null;
};
const fullName = (name: Name) =>
  [name?.firstName, name?.lastName].filter(Boolean).join(' ');
const byId = <TRecord extends { id: string }>(records: TRecord[]) =>
  new Map(records.map((record) => [record.id, record]));
export const followUpTaskId = (item: WebsiteIntakeItem) => {
  if (item.state === 'held') return v5('held-task', item.id);
  if (item.state === 'processed') return v5('task', item.id);
  return null;
};
const taskIds = (item: WebsiteIntakeItem) => [
  v5('task', item.id),
  v5('held-task', item.id),
];
export const CLOSED_STAGES = new Set([
  'CLOSED_WON',
  'CLOSED_LOST',
  'CUSTOMER',
  'WON',
  'LOST',
]);

// One instance per authenticated workspace operation. All reads and writes also
// run through the ORM's role intersection and row access policies.
export class SubmissionCrm {
  private readonly context = getWorkspaceContext();
  private readonly fields = new Map<string, OrmFlatFieldMetadata>(
    Object.values(this.context.flatFieldMetadataMaps.byUniversalIdentifier)
      .filter(isDefined)
      .filter((field) => field.isActive && !isMorphRelationHead(field))
      .map((field) => [field.objectMetadataId + '.' + field.name, field]),
  );

  constructor(
    private readonly orm: WorkspaceOrmManager,
    private readonly permissions: ObjectsPermissions,
    readonly currentMemberId: string,
  ) {}

  private access(object: string) {
    return this.permissions[this.context.objectIdByNameSingular[object]];
  }

  private field(object: string, name: string) {
    return this.fields.get(
      this.context.objectIdByNameSingular[object] + '.' + name,
    );
  }

  fieldId(object: string, name: string) {
    return this.field(object, name)?.id;
  }

  readable(object: string, field: string) {
    const id = this.fieldId(object, field);
    return (
      this.access(object)?.canReadObjectRecords &&
      (!id || this.access(object).restrictedFields[id]?.canRead !== false)
    );
  }

  canUpdate(object: string, ...fields: string[]) {
    return (
      !!this.access(object)?.canUpdateObjectRecords &&
      fields.every((field) => {
        const id = this.fieldId(object, field);
        return (
          this.readable(object, field) &&
          (!id || this.access(object).restrictedFields[id]?.canUpdate !== false)
        );
      })
    );
  }

  requireUpdate(object: string, ...fields: string[]) {
    if (!this.canUpdate(object, ...fields)) throw new ForbiddenException();
    return this.orm.getRepositoryWithContextPermissions(object);
  }

  private columns(object: string, name: string) {
    const field =
      this.field(object, name) ?? this.field(object, name.replace(/Id$/, ''));
    const fieldName = field?.name ?? name.replace(/Id$/, '');
    if (!this.readable(object, fieldName)) return [];
    if (field && isCompositeFieldMetadataType(field.type)) {
      const composite = compositeTypeDefinitions.get(field.type);
      return composite
        ? composite.properties.map((property) =>
            computeCompositeColumnName(field.name, property),
          )
        : [];
    }
    return [name];
  }

  async read<TRecord extends { id: string }>(
    object: string,
    select: string[],
    where?: WorkspaceFindOptions['where'],
  ): Promise<TRecord[]> {
    if (!this.access(object)?.canReadObjectRecords) return [];
    return this.orm.getRepositoryWithContextPermissions<TRecord>(object).find({
      select: ['id', ...select.flatMap((name) => this.columns(object, name))],
      where,
    });
  }

  async members() {
    const members = await this.read<Member>('workspaceMember', [
      'name',
      'userEmail',
      'avatarUrl',
    ]);
    return members
      .map((member) => ({
        id: member.id,
        name: fullName(member.name) || member.userEmail || '',
        email: member.userEmail || null,
        avatarUrl: member.avatarUrl || null,
      }))
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  async forms(items: WebsiteIntakeItem[], activeId?: string) {
    const formIds = items.map((item) => item.formId).filter(isDefined);
    const active = {
      definitionSource: 'SITE',
      status: 'ACTIVE',
      ...(activeId && { id: activeId }),
    };
    if (
      !['definitionSource', 'status', 'kind', 'sourceFormId'].every((name) =>
        this.readable('websiteForm', name),
      )
    )
      return [];
    const forms = await this.read<Form>(
      'websiteForm',
      [
        'name',
        'kind',
        'sourceFormId',
        'followUpOwnerId',
        'definitionSource',
        'status',
      ],
      formIds.length ? [active, { id: In(formIds) }] : active,
    );
    return forms.filter(isInboxForm).map((form) => ({
      id: form.id,
      name: form.name || form.sourceFormId || '',
      sourceFormId: form.sourceFormId ?? null,
      kind: form.kind,
      definitionSource: form.definitionSource,
      status: form.status,
      followUpOwnerId: form.followUpOwnerId ?? null,
    }));
  }

  async tasks(items: WebsiteIntakeItem[]) {
    if (!items.length) return [];
    return this.read<Task>('task', ['status', 'dueAt', 'assigneeId'], {
      id: In(items.flatMap(taskIds)),
    });
  }

  dealFields() {
    return {
      ...(this.fieldId('opportunity', 'engagementType') && {
        engagementType: 'CONSULTING',
      }),
      ...(this.fieldId('opportunity', 'salesStage')
        ? { salesStage: 'QUALIFICATION' }
        : { stage: 'NEW' }),
    };
  }

  private async contacts(items: WebsiteIntakeItem[]) {
    const personIds = items.map((row) => row.personId).filter(isDefined);
    const people = personIds.length
      ? await this.read<Person>(
          'person',
          [
            'name',
            'emails',
            'companyId',
            ...(this.fieldId('person', 'contactTypes') ? ['contactTypes'] : []),
          ],
          { id: In(personIds) },
        )
      : [];
    const companyIds = people
      .map((person) => person.companyId)
      .filter(isDefined);
    const linkedIds = items.map((row) => row.opportunityId).filter(isDefined);
    const stage = this.fieldId('opportunity', 'salesStage')
      ? 'salesStage'
      : 'stage';
    const canCount =
      this.readable('opportunity', 'pointOfContact') &&
      this.readable('opportunity', stage);
    const where = [
      ...(linkedIds.length ? [{ id: In(linkedIds) }] : []),
      ...(canCount && people.length
        ? [{ pointOfContactId: In(people.map((person) => person.id)) }]
        : []),
    ];
    const [companies, deals] = await Promise.all([
      companyIds.length
        ? this.read<{ id: string; name: string }>('company', ['name'], {
            id: In(companyIds),
          })
        : [],
      where.length
        ? this.read<Deal>(
            'opportunity',
            ['name', 'pointOfContactId', stage],
            where,
          )
        : [],
    ]);
    const companyMap = byId(companies);
    const totals = new Map<string, number>();
    for (const deal of deals) {
      const personId = deal.pointOfContactId;
      if (personId && deal[stage] && !CLOSED_STAGES.has(deal[stage]))
        totals.set(personId, (totals.get(personId) ?? 0) + 1);
    }
    return {
      people: byId(
        people.map((person) => {
          const company = person.companyId && companyMap.get(person.companyId);
          return {
            id: person.id,
            name: fullName(person.name),
            email: person.emails?.primaryEmail || null,
            companyId: company ? company.id : null,
            companyName: company ? company.name || null : null,
            contactTypes: person.contactTypes ?? [],
            openOpportunityCount: canCount
              ? (totals.get(person.id) ?? 0)
              : null,
          };
        }),
      ),
      opportunities: byId(
        deals.map((deal) => ({
          id: deal.id,
          name: deal.name ?? '',
          stage: deal[stage] ?? null,
        })),
      ),
    };
  }

  async enrich(items: WebsiteIntakeItem[], summary = false) {
    const [forms, members, tasks, { people, opportunities }] =
      await Promise.all([
        this.forms(items),
        summary ? [] : this.members(),
        this.tasks(items),
        this.contacts(summary ? [] : items),
      ]);
    const formMap = byId(forms);
    const memberMap = byId(members);
    const taskMap = byId(tasks);
    const submissions = items.map((item): WebsiteSubmission => {
      const taskId = followUpTaskId(item);
      const task = taskId ? taskMap.get(taskId) : null;
      const person = item.personId ? (people.get(item.personId) ?? null) : null;
      const opportunity = item.opportunityId
        ? (opportunities.get(item.opportunityId) ?? null)
        : null;
      return {
        ...item,
        person,
        opportunity,
        form: item.formId
          ? (formMap.get(item.formId) ?? null)
          : (forms.find((form) => form.sourceFormId === item.sourceFormId) ??
            null),
        task: task
          ? {
              id: task.id,
              status: task.status ?? null,
              dueAt: task.dueAt ? new Date(task.dueAt).toISOString() : null,
              assigneeId: task.assigneeId ?? null,
              assigneeName: task.assigneeId
                ? memberMap.get(task.assigneeId)?.name || null
                : null,
            }
          : null,
      };
    });
    return {
      submissions,
      members,
      currentMemberId: this.currentMemberId,
      activeForms: forms.filter(
        (form) => form.definitionSource === 'SITE' && form.status === 'ACTIVE',
      ),
      canUpdateFormOwner: this.canUpdate('websiteForm', 'followUpOwner'),
    };
  }
}
