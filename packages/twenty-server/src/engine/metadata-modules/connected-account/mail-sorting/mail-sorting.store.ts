import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { PermissionFlagType } from 'twenty-shared/constants';
import { WorkspaceActivationStatus } from 'twenty-shared/workspace';
import { IsNull, Repository } from 'typeorm';

import { RedisClientService } from 'src/engine/core-modules/redis-client/redis-client.service';
import { type EncryptedString } from 'src/engine/core-modules/secret-encryption/branded-strings/encrypted-string.type';
import { plaintextStringSchema } from 'src/engine/core-modules/secret-encryption/branded-strings/plaintext-string.type';
import { SecretEncryptionService } from 'src/engine/core-modules/secret-encryption/secret-encryption.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { PermissionsService } from 'src/engine/metadata-modules/permissions/permissions.service';
import { WorkspaceManyOrAllFlatEntityMapsCacheService } from 'src/engine/metadata-modules/flat-entity/services/workspace-many-or-all-flat-entity-maps-cache.service';

import { senderFacts, senderQuery } from './sender-facts';
import {
  BUILT_INS,
  type Config,
  configSchema,
  held,
  key,
  senderFact,
  what,
  who,
  why,
} from './sortera';

export type MailboxOwner = {
  workspaceId: string;
  userWorkspaceId: string;
};

export type LabelChoice = Pick<
  SortingActivity,
  'labels' | 'labelKeys' | 'why' | 'held' | 'senderFact'
> & { id: string; skipsInbox: boolean };
export type LabelChange = {
  id: string;
  added: string[];
  manual?: string[];
  archived: boolean;
  historyId: string;
};

const activitySchema = z.object({
  sender: z.string(),
  subject: z.string(),
  threadId: z.string().optional(),
  labels: z.array(z.string()),
  labelKeys: z.array(key).optional(),
  why: why.optional(),
  held: held.optional(),
  senderFact: senderFact.optional(),
  archived: z.boolean(),
  source: z.enum(['incoming', 'inbox', 'correction']),
});
export type SortingActivity = z.infer<typeof activitySchema>;
const storedActivitySchema = activitySchema.extend({
  labelKeys: z.array(key).optional().catch(undefined),
  why: why.optional().catch(undefined),
  held: held.optional().catch(undefined),
  senderFact: senderFact.optional().catch(undefined),
});

type Receipt = { id: string; labelId: string; historyId: string };

const labelChange = ({ labelId, id, historyId }: Receipt): LabelChange => ({
  id,
  historyId,
  ...(labelId.startsWith('{')
    ? JSON.parse(labelId)
    : { added: [labelId], archived: false }),
});

export type SortingPlan = {
  id: string;
  account: string;
  revision?: string;
  config: Config;
  choices: LabelChoice[];
  future: boolean;
  recheck?: EncryptedString;
};

export type SortingConnection = {
  account: string;
  connectionId?: string;
  revision?: string;
  refreshToken: string;
  scope: 'readonly' | 'modify';
  config?: Config;
  labelIds?: Record<string, string>;
  rename?: string[];
  historyId?: string;
  checkedAt?: number;
  attemptedAt?: number;
  interrupted?: boolean;
  failures?: number;
};

type Temporary = {
  preview: {
    id: string;
    account: string;
    historyId: string | null;
    connectionId?: string;
    inbox: string[];
    ids: string[];
  };
  consent: {
    id: string;
    verifier: string;
    account?: string;
    connectionId?: string;
    revision?: string;
    plan?: Omit<SortingPlan, 'id'>;
    scope: SortingConnection['scope'];
  };
  plan: SortingPlan;
};

const answer = z.object({
  model: configSchema.shape.model.unwrap(),
  seen: z.object({
    who,
    what,
    p_who: z.number(),
    p_what: z.number(),
    needs_me: z.number(),
    now: z.number(),
    money: z.number(),
    recruiting: z.number(),
    many: z.number(),
  }),
  answers: z.record(z.string(), z.number()),
  facts: z.object({ sender: z.string() }),
});

@Injectable()
export class MailSortingStore {
  constructor(
    @InjectRepository(UserWorkspaceEntity)
    private readonly members: Repository<UserWorkspaceEntity>,
    private readonly permissions: PermissionsService,
    private readonly secrets: SecretEncryptionService,
    private readonly redis: RedisClientService,
    private readonly metadata: WorkspaceManyOrAllFlatEntityMapsCacheService,
  ) {}

  async owner(
    workspaceId: string,
    userWorkspaceId: string,
  ): Promise<MailboxOwner> {
    const member = await this.members.findOne({
      where: {
        id: userWorkspaceId,
        workspaceId,
        user: { disabled: false, deletedAt: IsNull() },
        workspace: {
          activationStatus: WorkspaceActivationStatus.ACTIVE,
          deletedAt: IsNull(),
        },
      },
      select: { id: true },
    });

    if (
      !member ||
      !(await this.permissions.userHasWorkspaceSettingPermission({
        workspaceId,
        userWorkspaceId,
        setting: PermissionFlagType.CONNECTED_ACCOUNTS,
        applicationId: undefined,
      }))
    )
      throw new ForbiddenException();

    return { userWorkspaceId, workspaceId };
  }

  async senderScope(owner: MailboxOwner) {
    const statement = await senderQuery(owner, this.permissions, this.metadata);
    return createHash('sha256')
      .update(JSON.stringify([owner.userWorkspaceId, statement]))
      .digest('hex');
  }

  sealForConfirmation(owner: MailboxOwner, mails: object[]) {
    return this.secrets.encryptVersioned(
      plaintextStringSchema.parse(
        JSON.stringify({ userWorkspaceId: owner.userWorkspaceId, mails }),
      ),
      owner,
    );
  }

  confirmationMails(owner: MailboxOwner, sealed: EncryptedString): object[] {
    const { userWorkspaceId, mails } = JSON.parse(
      this.secrets.decryptVersionedOrThrow(sealed, owner),
    );
    if (userWorkspaceId !== owner.userWorkspaceId)
      throw new ForbiddenException();
    return mails;
  }

  async senderFacts(owner: MailboxOwner, fresh = false) {
    return senderFacts(
      (sql) => this.members.manager.query(sql),
      await senderQuery(owner, this.permissions, this.metadata),
      fresh,
    );
  }

  async load(owner: MailboxOwner): Promise<SortingConnection | undefined> {
    const [row] = await this.members.sql<{ connection: EncryptedString }[]>`
      SELECT connection FROM scope.sortera WHERE member = ${owner.userWorkspaceId}
    `;

    if (!row) return;

    const { userWorkspaceId, connection } = JSON.parse(
      this.secrets.decryptVersionedOrThrow(row.connection, owner),
    );

    if (userWorkspaceId !== owner.userWorkspaceId)
      throw new ForbiddenException();

    if (connection.names) {
      connection.config = {
        labels: BUILT_INS.map((key) => ({
          key,
          name: connection.names[key] ?? key,
          on: !!connection.names[key],
          action: 'label',
        })),
      };
      delete connection.names;
    }
    return connection;
  }

  async save(owner: MailboxOwner, connection: SortingConnection) {
    const plaintext = plaintextStringSchema.parse(
      JSON.stringify({
        userWorkspaceId: owner.userWorkspaceId,
        connection,
      }),
    );

    await this.members.sql`
      INSERT INTO scope.sortera (member, connection)
      VALUES (${owner.userWorkspaceId}, ${this.secrets.encryptVersioned(plaintext, owner)})
      ON CONFLICT (member) DO UPDATE SET connection = EXCLUDED.connection
    `;
  }

  async undoCount({ userWorkspaceId }: MailboxOwner) {
    const [row] = await this.members.sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM scope.sortera_label WHERE member = ${userWorkspaceId} AND undoable
    `;

    return row.count;
  }

  async undoBatch({ userWorkspaceId }: MailboxOwner) {
    const rows = await this.members.sql<Receipt[]>`
      SELECT message_id AS id, label_id AS "labelId", history_id AS "historyId"
      FROM scope.sortera_label WHERE member = ${userWorkspaceId} AND undoable
      ORDER BY message_id DESC LIMIT 50
    `;
    return rows.map(labelChange);
  }

  async undoableEntry({ userWorkspaceId }: MailboxOwner, entry: string) {
    const [row] = await this.members.sql<Receipt[]>`
      SELECT l.message_id AS id, l.label_id AS "labelId", l.history_id AS "historyId"
      FROM scope.sortera_activity a
      JOIN scope.sortera_label l ON l.member = a.member AND l.message_id = a.message_id AND l.undoable
      WHERE a.member = ${userWorkspaceId} AND a.id = ${entry} AND a.pending_since IS NULL AND a.undone IS NULL
    `;
    if (!row) throw new ConflictException();
    return labelChange(row);
  }

  async recorded({ userWorkspaceId }: MailboxOwner, choices: { id: string }[]) {
    const done = new Map<string, string[] | undefined>();
    if (!choices.length) return done;
    const rows = await this.members.sql<{ id: string; receipt: string }[]>`
      SELECT message_id AS id, label_id AS receipt FROM scope.sortera_label
      WHERE member = ${userWorkspaceId} AND message_id = ANY(${choices.map(({ id }) => id)}::text[])
    `;
    for (const { id, receipt } of rows)
      done.set(
        id,
        receipt.startsWith('{') ? JSON.parse(receipt).manual : undefined,
      );
    return done;
  }

  async activity(owner: MailboxOwner, before?: string) {
    const rows = await this.members.sql<
      {
        id: string;
        at: Date;
        detail: EncryptedString;
        pending: boolean;
        undone: boolean | null;
        undoable: boolean;
      }[]
    >`
      SELECT a.id, a.sorted_at AS at, a.detail, a.undone, a.pending_since IS NOT NULL AS pending,
        a.pending_since IS NULL AND a.undone IS NULL AND l.message_id IS NOT NULL AS undoable
      FROM scope.sortera_activity a
      LEFT JOIN scope.sortera_label l ON l.member = a.member AND l.message_id = a.message_id AND l.undoable
      WHERE a.member = ${owner.userWorkspaceId} AND (${before ?? null}::bigint IS NULL OR a.id < ${before ?? null}::bigint)
      ORDER BY a.id DESC LIMIT 41
    `;
    const entries = rows
      .slice(0, 40)
      .map(({ id, at, detail, undone, pending, undoable }) => {
        const {
          userWorkspaceId,
          activity,
        }: { userWorkspaceId: string; activity: unknown } = JSON.parse(
          this.secrets.decryptVersionedOrThrow(detail, owner),
        );
        if (userWorkspaceId !== owner.userWorkspaceId)
          throw new ForbiddenException();
        return {
          id,
          at,
          undone,
          pending,
          undoable,
          ...storedActivitySchema.parse(activity),
        };
      });
    return { entries, more: rows.length > entries.length };
  }

  async prepareChange(
    owner: MailboxOwner,
    change: LabelChange,
    activity: SortingActivity,
  ) {
    const { userWorkspaceId } = owner;
    const { id, historyId, ...labels } = change;
    if (!labels.added.length && !labels.archived) {
      const saved = await this.members.sql<{ message_id: string }[]>`
        INSERT INTO scope.sortera_label (member, message_id, label_id, history_id, undoable)
        SELECT ${userWorkspaceId}, ${id}, ${JSON.stringify(labels)}, ${historyId}, false
        WHERE NOT EXISTS (SELECT 1 FROM scope.sortera_activity
          WHERE member = ${userWorkspaceId} AND message_id = ${id} AND pending_since IS NOT NULL)
        RETURNING message_id
      `;
      if (!saved.length) throw new ConflictException();
      return;
    }
    const detail = this.secrets.encryptVersioned(
      plaintextStringSchema.parse(
        JSON.stringify({
          userWorkspaceId,
          activity: activitySchema.parse(activity),
          change,
        }),
      ),
      owner,
    );
    const [row] = await this.members.sql<{ id: string }[]>`
      INSERT INTO scope.sortera_activity AS a (member, message_id, detail, pending_since)
      VALUES (${userWorkspaceId}, ${id}, ${detail}, ${historyId})
      ON CONFLICT (member, message_id) WHERE pending_since IS NOT NULL
      DO UPDATE SET detail = EXCLUDED.detail, sorted_at = now()
      WHERE a.pending_since = EXCLUDED.pending_since
      RETURNING id
    `;
    if (!row) throw new ConflictException();
    return row.id;
  }

  async confirmChange(
    { userWorkspaceId }: MailboxOwner,
    entry: string,
    { id, historyId, ...labels }: LabelChange,
  ) {
    await this.members.sql`
      WITH confirmed AS (
        UPDATE scope.sortera_activity SET pending_since = NULL
        WHERE member = ${userWorkspaceId} AND id = ${entry} AND message_id = ${id}
          AND pending_since = ${historyId}
        RETURNING member, message_id
      )
      INSERT INTO scope.sortera_label (member, message_id, label_id, history_id)
      SELECT member, message_id, ${JSON.stringify(labels)}, ${historyId} FROM confirmed
    `;
  }

  async cancelChange({ userWorkspaceId }: MailboxOwner, entry: string) {
    await this.members.sql`
      DELETE FROM scope.sortera_activity WHERE member = ${userWorkspaceId}
        AND id = ${entry} AND pending_since IS NOT NULL
    `;
  }

  async pendingChange(
    owner: MailboxOwner,
    entry: string,
  ): Promise<LabelChange | undefined> {
    const [row] = await this.members.sql<{ detail: EncryptedString }[]>`
      SELECT detail FROM scope.sortera_activity WHERE member = ${owner.userWorkspaceId}
        AND id = ${entry} AND pending_since IS NOT NULL
    `;
    if (!row) return;
    const { userWorkspaceId, change } = JSON.parse(
      this.secrets.decryptVersionedOrThrow(row.detail, owner),
    );
    if (userWorkspaceId !== owner.userWorkspaceId)
      throw new ForbiddenException();
    return change;
  }

  async resolveChange(
    { userWorkspaceId }: MailboxOwner,
    entry: string,
    restored: boolean,
  ) {
    await this.members.sql`
      UPDATE scope.sortera_activity SET pending_since = NULL, undone = ${restored}
      WHERE member = ${userWorkspaceId} AND id = ${entry} AND pending_since IS NOT NULL
    `;
  }

  async trimActivity({ userWorkspaceId }: MailboxOwner) {
    await this.members.sql`
      DELETE FROM scope.sortera_activity WHERE member = ${userWorkspaceId} AND pending_since IS NULL
      AND id <= (SELECT id FROM scope.sortera_activity WHERE member = ${userWorkspaceId} AND pending_since IS NULL
                 ORDER BY id DESC OFFSET 500 LIMIT 1)
    `;
  }

  async forget(
    { userWorkspaceId }: MailboxOwner,
    change: LabelChange,
    undone: boolean,
    entry?: string,
  ) {
    await this.members.sql`
      WITH removed AS (
        DELETE FROM scope.sortera_label
        WHERE member = ${userWorkspaceId} AND message_id = ${change.id} AND history_id = ${change.historyId}
        RETURNING member, message_id
      )
      UPDATE scope.sortera_activity a SET undone = ${undone} FROM removed r
      WHERE a.member = r.member AND a.message_id = r.message_id AND a.undone IS NULL AND a.pending_since IS NULL
        AND (${entry ?? null}::bigint IS NULL OR a.id = ${entry ?? null}::bigint)
    `;
  }

  async answers(
    { userWorkspaceId }: MailboxOwner,
    connection: SortingConnection,
  ) {
    const { account, connectionId, config } = connection;
    const identity = connectionId ?? connection.refreshToken;
    const prefix =
      createHash('sha256')
        .update(JSON.stringify([account, identity]))
        .digest('hex') + ':';
    const descriptions = new Map<string, string>();
    for (const { key, ask } of config?.labels ?? []) {
      if (ask && !BUILT_INS.includes(key))
        descriptions.set(ask, createHash('sha256').update(ask).digest('hex'));
    }
    const restore = new Map(
      [...descriptions].map(([text, digest]) => [digest, text]),
    );
    const translate = (
      scores: Record<string, number>,
      names: Map<string, string>,
    ) =>
      Object.fromEntries(
        [...names]
          .filter(([key]) => typeof scores[key] === 'number')
          .map(([key, name]) => [name, scores[key]]),
      );
    const redis = this.redis.getClient();
    const saved = await redis.hgetall(`sortera:${userWorkspaceId}:seen`);
    const known: Record<string, object> = Object.create(null);
    for (const [field, value] of Object.entries(saved)) {
      if (!field.startsWith(prefix)) continue;
      const cached = JSON.parse(value);
      known[field.slice(prefix.length)] = {
        ...cached,
        answers: translate(cached.answers, restore),
      };
    }
    const entries: Record<string, string> = {};
    return {
      entries,
      known,
      keep: (id: string, evidence: object) => {
        const { model, seen, answers: scores, facts } = answer.parse(evidence);
        if (facts.sender !== 'unknown' && facts.sender !== 'correspondent')
          return;
        const answers = translate(scores, descriptions);
        const wrote = facts.sender === 'correspondent' ? true : undefined;
        entries[prefix + id] = JSON.stringify({ model, seen, answers, wrote });
      },
    };
  }

  async forgetPreviews({ userWorkspaceId }: MailboxOwner, id?: string) {
    const prefix = `sortera:${userWorkspaceId}:preview`;
    const index = prefix + 's';
    const redis = this.redis.getClient();
    if (id)
      await redis
        .multi()
        .srem(index, id)
        .del(prefix + ':' + id)
        .exec();
    else {
      const ids = await redis.smembers(index);
      await redis.del(index, ...ids.map((item) => prefix + ':' + item));
    }
  }

  async disconnect(owner: MailboxOwner) {
    await this.members
      .sql`DELETE FROM scope.sortera WHERE member = ${owner.userWorkspaceId}`;
    await this.forgetPreviews(owner);
    await this.redis
      .getClient()
      .del(
        ...['preview', 'consent', 'plan', 'seen'].map(
          (kind) => `sortera:${owner.userWorkspaceId}:${kind}`,
        ),
      );
  }

  async remember<Kind extends keyof Temporary>(
    owner: MailboxOwner,
    kind: Kind,
    data: Omit<Temporary[Kind], 'id'>,
    id: string = randomUUID(),
    entries?: Record<string, string>,
  ) {
    const prefix = `sortera:${owner.userWorkspaceId}:`;
    const redis = this.redis.getClient();
    const value = JSON.stringify({ ...data, id });
    const ttl = 15 * 60;
    if (kind !== 'preview') await redis.set(prefix + kind, value, 'EX', ttl);
    else {
      const index = prefix + 'previews';
      const key = prefix + 'preview:' + id;
      const batch = redis.multi().sadd(index, id).expire(index, ttl);
      if (entries) {
        const seen = prefix + 'seen';
        batch.del(seen);
        if (Object.keys(entries).length)
          batch.hset(seen, entries).expire(seen, 30 * 86400);
      }
      const result = await batch.set(key, value, 'EX', ttl).exec();
      if (!result || result.some(([error]) => error))
        throw new Error('preview');
    }

    return id;
  }

  async recall<Kind extends keyof Temporary>(
    owner: MailboxOwner,
    kind: Kind,
    takeOrId: boolean | string = false,
  ): Promise<Temporary[Kind] | undefined> {
    const suffix = typeof takeOrId === 'string' ? ':' + takeOrId : '';
    const key = `sortera:${owner.userWorkspaceId}:${kind}` + suffix;
    const client = this.redis.getClient();
    const value =
      takeOrId === true ? await client.getdel(key) : await client.get(key);

    return value ? JSON.parse(value) : undefined;
  }
}
