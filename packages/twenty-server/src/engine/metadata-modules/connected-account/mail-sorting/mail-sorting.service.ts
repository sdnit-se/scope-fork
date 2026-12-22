import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { z } from 'zod';

import { CacheLockService } from 'src/engine/core-modules/cache-lock/cache-lock.service';
import { InjectMessageQueue } from 'src/engine/core-modules/message-queue/decorators/message-queue.decorator';
import { Process } from 'src/engine/core-modules/message-queue/decorators/process.decorator';
import { Processor } from 'src/engine/core-modules/message-queue/decorators/processor.decorator';
import { MessageQueue } from 'src/engine/core-modules/message-queue/message-queue.constants';
import { MessageQueueService } from 'src/engine/core-modules/message-queue/services/message-queue.service';

import { rateLimited, updateLabels } from './gmail-labels';
import {
  gmailProfile,
  MailSortingGoogleService,
} from './mail-sorting-google.service';
import {
  type MailboxOwner,
  MailSortingStore,
  type SortingConnection,
  type SortingPlan,
} from './mail-sorting.store';
import {
  needsPerson,
  key,
  configSchema,
  selection,
  reviewSchema,
  sortera,
  updatesSchema,
  warnFailure,
} from './sortera';

const evidence = z.looseObject({ mail: z.looseObject({ id: z.string() }) });
const revision = z.uuid().optional();
const entryId = z.string().regex(/^[1-9]\d{0,17}$/);
const previewRef = {
  previewId: z.uuid(),
  account: z.string().optional(),
  revision,
};
const previewFields = {
  ...previewRef,
  config: configSchema,
  mails: z.array(evidence).max(200),
};
const corrections = z.array(key).max(100);
const commandSchema = z.discriminatedUnion('action', [
  z.object({ action: z.enum(['status', 'connect']) }),
  z.strictObject({
    action: z.literal('history'),
    account: z.string().min(1),
    connectionId: z.uuid().optional(),
    before: entryId,
  }),
  z.strictObject({
    action: z.literal('undoEntry'),
    account: z.string().min(1),
    connectionId: z.uuid().optional(),
    entry: entryId,
  }),
  z.strictObject({
    action: z.literal('checkNow'),
    account: z.string().min(1),
    connectionId: z.uuid().optional(),
  }),
  z.strictObject({
    action: z.literal('resolve'),
    account: z.string().min(1),
    connectionId: z.uuid().optional(),
    revision,
    entry: entryId,
    restore: z.boolean(),
  }),
  z.strictObject({
    action: z.literal('incoming'),
    account: z.string().min(1),
    connectionId: z.uuid().optional(),
    revision,
    config: configSchema,
  }),
  z.object({
    action: z.literal('start'),
    ...previewFields,
    manual: z.record(z.string(), corrections),
    include: z.boolean(),
    future: z.boolean(),
  }),
  z.object({
    action: z.literal('decide'),
    ...previewFields,
    ask: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('correct'),
    ...previewRef,
    id: z.string(),
    labels: corrections.min(1),
  }),
  z.object({
    action: z.literal('save'),
    account: z.string(),
    connectionId: z.uuid().optional(),
    revision,
    automatic: z.boolean().default(true),
    config: configSchema,
  }),
  z.object({ action: z.enum(['confirm', 'cancel']), id: z.uuid() }),
  z.object({
    action: z.enum(['stop', 'undo', 'disconnect', 'reconnect']),
    account: z.string().min(1),
    connectionId: z.uuid().optional(),
  }),
]);

const JOB = 'SorteraNewMail';
const CHECK_NOW_COOLDOWN_MS = 15_000;

const saveRules = (
  connection: SortingConnection,
  config: SortingPlan['config'],
) => {
  const rename = config.labels
    .filter(
      ({ key, name }) =>
        connection.labelIds?.[key] &&
        (connection.rename?.includes(key) ||
          connection.config?.labels.some(
            (label) => label.key === key && label.name !== name,
          )),
    )
    .map(({ key }) => key);
  return { ...connection, config, rename, revision: randomUUID() };
};

const retryQuotaRefusal = async <T>(attempt: () => Promise<T>) => {
  for (let delay = 1000; ; delay *= 2) {
    try {
      return await attempt();
    } catch (error) {
      if (!rateLimited(error) || delay > 32000) throw error;
      await wait(delay);
    }
  }
};

@Processor(MessageQueue.messagingQueue)
export class MailSortingService {
  constructor(
    private readonly store: MailSortingStore,
    private readonly google: MailSortingGoogleService,
    private readonly locks: CacheLockService,
    @InjectMessageQueue(MessageQueue.messagingQueue)
    private readonly queue: MessageQueueService,
  ) {}

  exclusive<Result>(
    owner: MailboxOwner,
    run: () => Promise<Result>,
    maxRetries = 300,
  ) {
    return this.locks.withLock(run, `sortera:${owner.userWorkspaceId}`, {
      ttl: 30000,
      maxRetries,
    });
  }

  private async status(owner: MailboxOwner, connection?: SortingConnection) {
    const pending = await this.store.recall(owner, 'plan');
    const plan =
      pending?.account === connection?.account &&
      pending?.revision === connection?.revision
        ? pending
        : undefined;

    return {
      available: this.google.available,
      account: connection?.account,
      connectionId: connection?.connectionId,
      revision: connection?.revision,
      config: plan?.config ?? connection?.config,
      factsScope: connection ? await this.store.senderScope(owner) : undefined,
      canLabel: connection?.scope === 'modify',
      automatic: Boolean(connection?.historyId),
      checkedAt: connection?.checkedAt,
      retrying: !!connection?.historyId && !!connection.failures,
      history:
        connection && !plan ? await this.store.activity(owner) : undefined,
      interrupted: connection?.interrupted,
      undoCount: connection ? await this.store.undoCount(owner) : 0,
      plan: plan?.config
        ? {
            id: plan.id,
            count: plan.choices.filter((m) => m.labels.length > 0).length,
            future: plan.future,
            leaving: plan.choices.filter((mail) => mail.skipsInbox).length,
          }
        : undefined,
    };
  }

  async command(owner: MailboxOwner, body: unknown) {
    const result = commandSchema.safeParse(body);

    if (!result.success) throw new BadRequestException();
    const command = result.data;
    const connection = await this.store.load(owner);

    if (command.action === 'status') return this.status(owner, connection);
    if (command.action === 'connect') {
      if (connection) throw new ConflictException();

      return this.google.authorize(owner);
    }

    if (
      'account' in command &&
      !('previewId' in command) &&
      command.connectionId !== connection?.connectionId
    )
      throw new ConflictException();
    if (
      ('previewId' in command ||
        command.action === 'incoming' ||
        command.action === 'save') &&
      command.revision !== connection?.revision
    )
      throw new ConflictException();

    if (command.action === 'incoming' || command.action === 'history') {
      if (!connection || connection.account !== command.account)
        throw new ConflictException();
      if (command.action === 'history')
        return this.store.activity(owner, command.before);
      if (connection.historyId) throw new ConflictException();
      return this.start(owner, connection, {
        account: connection.account,
        config: command.config,
        future: true,
        choices: [],
      });
    }

    if ('previewId' in command) {
      const preview = await this.store.recall(
        owner,
        'preview',
        command.previewId,
      );
      if (
        !preview ||
        !connection ||
        command.account !== connection.account ||
        command.account !== preview.account ||
        preview.id !== command.previewId ||
        preview.connectionId !== connection.connectionId ||
        (command.action === 'start' &&
          preview.historyId !== (connection.historyId ?? null))
      )
        throw new ConflictException();
      if (command.action === 'correct') {
        if (!preview.inbox.includes(command.id)) throw new ConflictException();
      } else {
        const { config, mails } = command;
        const ids = mails.map((m) => m.mail.id);
        if (
          new Set(ids).size !== ids.length ||
          ids.some((id) => !preview.ids?.includes(id))
        )
          throw new BadRequestException();
        const checkSent =
          command.action === 'start' &&
          command.include &&
          ids.some(
            (id) =>
              preview.inbox.includes(id) && !Array.isArray(command.manual[id]),
          );
        const review = reviewSchema.parse(
          await sortera({
            config,
            mails,
            ask: command.action === 'start' || command.ask,
            ...(command.action === 'start' && command.include
              ? { facts: await this.store.senderFacts(owner, true) }
              : {}),
            ...(checkSent
              ? {
                  client: this.google.client(connection),
                  account: connection.account,
                }
              : {}),
          }),
        );
        if (command.action === 'decide') {
          await this.store.remember(owner, 'preview', preview, preview.id);
          return review;
        }
        const { future, include, manual } = command;
        const choices = include
          ? review.mails.flatMap((mail) => {
              if (!preview.inbox.includes(mail.id)) return [];
              const labels = manual[mail.id];
              if (Array.isArray(labels))
                return [{ id: mail.id, labels, skipsInbox: false }];
              return mail.labels.length ? [selection.parse(mail)] : [];
            })
          : [];
        if (review.unasked.length) throw new BadRequestException();
        const moving = new Set(
          choices
            .filter((choice) => choice.skipsInbox)
            .map((choice) => choice.id),
        );
        const plan = { account: preview.account, config, choices, future };
        if (connection.scope === 'modify' || !moving.size)
          return this.start(owner, connection, plan);
        const recheck = review.mails
          .filter((mail) => moving.has(mail.id))
          .map((item) => {
            const row = evidence.parse(item.evidence);
            return { ...row, mail: { ...row.mail, snippet: '' } };
          });
        return this.start(owner, connection, {
          ...plan,
          recheck: this.store.sealForConfirmation(owner, recheck),
        });
      }
    }

    if (
      !connection ||
      ('account' in command && command.account !== connection.account)
    ) {
      throw new ConflictException();
    }

    if (command.action === 'reconnect')
      return this.google.authorize(owner, connection);
    if (command.action === 'checkNow') {
      if (
        connection.scope !== 'modify' ||
        !connection.historyId ||
        !connection.config
      )
        throw new ConflictException();
      const lastAttempt = Math.max(
        connection.checkedAt ?? 0,
        connection.attemptedAt ?? 0,
      );
      const elapsed = Date.now() - lastAttempt;
      if (lastAttempt && elapsed >= 0 && elapsed < CHECK_NOW_COOLDOWN_MS)
        return this.status(owner, connection);
      await this.runNewMail(owner, true);
      return this.status(owner, await this.store.load(owner));
    }
    if (command.action === 'undoEntry') {
      if (connection.scope !== 'modify') throw new ConflictException();
      const change = await this.store.undoableEntry(owner, command.entry);
      const client = this.google.client(connection);
      await gmailProfile(client, connection.account);
      await updateLabels(
        client,
        connection,
        { undoEntry: command.entry, change },
        this.store,
        owner,
      );
      return this.status(owner, connection);
    }
    if (command.action === 'resolve') {
      const { entry, restore } = command;
      const change = await this.store.pendingChange(owner, entry);
      if (!change) throw new ConflictException();
      if (restore) {
        const client = this.google.client(connection);
        await gmailProfile(client, connection.account);
        await updateLabels(
          client,
          connection,
          { entry, change },
          this.store,
          owner,
        );
      } else {
        await this.store.resolveChange(owner, entry, false);
      }
      return this.status(owner, connection);
    }
    if (command.action === 'save') {
      if (command.automatic !== Boolean(connection.historyId))
        throw new ConflictException();
      if (!command.config.labels.some((label) => label.on))
        throw new BadRequestException();
      if (!command.automatic) {
        const next = saveRules(connection, command.config);
        await this.store.save(owner, next);
        return this.status(owner, next);
      }
    }
    if (command.action === 'save' || command.action === 'correct') {
      const correction = command.action === 'correct';
      const config = correction ? connection.config : command.config;
      if (!connection.historyId || !config) throw new ConflictException();
      const choices = correction
        ? [{ id: command.id, labels: command.labels, skipsInbox: false }]
        : [];
      const client = this.google.client(connection);
      await gmailProfile(client, connection.account);
      if (!correction) Object.assign(connection, saveRules(connection, config));
      await updateLabels(
        client,
        connection,
        { config, choices, correction },
        this.store,
        owner,
      );
    } else if (command.action === 'confirm' || command.action === 'cancel') {
      const plan = await this.store.recall(owner, 'plan');

      if (
        !plan?.config ||
        plan.id !== command.id ||
        plan.account !== connection.account ||
        plan.revision !== connection.revision ||
        connection.scope !== 'modify'
      )
        throw new ConflictException();

      if (command.action === 'confirm')
        await this.recheckMoves(owner, connection, plan);
      await this.store.recall(owner, 'plan', true);
      if (command.action === 'confirm')
        await this.apply(owner, connection, plan);
    } else {
      await this.stop(owner, connection);
      if (command.action === 'disconnect') {
        await this.store.disconnect(owner);

        return this.status(owner);
      }
      if (command.action === 'undo')
        await this.apply(owner, connection, 'undo');
    }

    return this.status(owner, connection);
  }

  private async recheckMoves(
    owner: MailboxOwner,
    connection: SortingConnection,
    plan: SortingPlan,
  ) {
    if (!plan.choices.some((choice) => choice.skipsInbox)) return;
    if (!plan.recheck) throw new ConflictException();
    const checked = reviewSchema.parse(
      await sortera({
        client: this.google.client(connection),
        account: connection.account,
        config: plan.config,
        mails: this.store.confirmationMails(owner, plan.recheck),
        facts: await this.store.senderFacts(owner, true),
        ask: false,
      }),
    );
    const byId = new Map(checked.mails.map((mail) => [mail.id, mail]));
    for (const choice of plan.choices) {
      if (!choice.skipsInbox) continue;
      const verified = byId.get(choice.id);
      if (!verified?.skipsInbox || !verified.inInbox) {
        choice.skipsInbox = false;
        if (verified?.held) choice.held = verified.held;
        else if (!verified || choice.held === null) choice.held = 'unproven';
      }
    }
  }

  private async start(
    owner: MailboxOwner,
    connection: SortingConnection,
    plan: Omit<SortingPlan, 'id'>,
  ) {
    const { config, choices, future } = plan;
    const enabled = new Set(
      config.labels.filter((l) => l.on).map((l) => l.key),
    );
    if (
      !enabled.size ||
      (!future && !choices.length) ||
      new Set(choices.map((c) => c.id)).size !== choices.length ||
      choices.some((c) => c.labels.some((k) => !enabled.has(k)))
    )
      throw new BadRequestException();
    await this.store.forgetPreviews(owner);
    await this.store.recall(owner, 'plan', true);
    if (connection.scope !== 'modify')
      return this.google.authorize(owner, connection, plan);
    await this.apply(owner, connection, plan);
    return this.status(owner, connection);
  }

  private async stop(owner: MailboxOwner, connection: SortingConnection) {
    if (!connection.historyId) return;

    delete connection.historyId;
    await this.store.save(owner, connection);
    await this.queue.removeCron({ jobName: JOB, jobId: owner.userWorkspaceId });
  }

  private async apply(
    owner: MailboxOwner,
    connection: SortingConnection,
    action: Omit<SortingPlan, 'id'> | 'undo',
  ) {
    if (connection.scope !== 'modify') throw new ForbiddenException();
    const client = this.google.client(connection);
    const save = () => this.store.save(owner, connection);

    await this.stop(owner, connection);
    connection.interrupted = true;
    await save();
    const { historyId } = await retryQuotaRefusal(() =>
      gmailProfile(client, connection.account),
    );

    if (action !== 'undo')
      Object.assign(connection, saveRules(connection, action.config));
    if (action === 'undo' || action.choices.length) {
      await retryQuotaRefusal(() =>
        updateLabels(client, connection, action, this.store, owner),
      );
    }
    if (action !== 'undo' && action.future) {
      if (!historyId) throw new ServiceUnavailableException();

      connection.historyId = historyId;
      delete connection.checkedAt;
      delete connection.attemptedAt;
      await this.queue.addCron({
        jobName: JOB,
        jobId: owner.userWorkspaceId,
        data: owner,
        options: { repeat: { every: 300000 } },
      });
    }
    delete connection.failures;
    delete connection.interrupted;
    await save();
  }

  @Process(JOB)
  async newMail(owner: MailboxOwner) {
    const run = this.exclusive(owner, () => this.runNewMail(owner));
    await run.catch((error) => warnFailure('new mail', error));
  }

  private async runNewMail(owner: MailboxOwner, manual = false) {
    const connection = await this.store.load(owner);

    if (
      !connection?.historyId ||
      !connection.config ||
      connection.scope !== 'modify'
    ) {
      await this.queue.removeCron({
        jobName: JOB,
        jobId: owner.userWorkspaceId,
      });

      return;
    }

    const { config, historyId } = connection;
    const failed = async (error: unknown, pause: boolean) => {
      warnFailure('new mail', error);
      connection.attemptedAt = Date.now();
      connection.failures = manual
        ? Math.max(connection.failures ?? 0, 1)
        : (connection.failures ?? 0) + 1;
      if (!pause && (manual || connection.failures < 12))
        return this.store.save(owner, connection);
      connection.interrupted = true;
      await this.stop(owner, connection);
    };
    let updates: z.infer<typeof updatesSchema>;
    let client: ReturnType<MailSortingGoogleService['client']>;

    try {
      await this.store.owner(owner.workspaceId, owner.userWorkspaceId);
      client = this.google.client(connection);
      updates = updatesSchema.parse(
        await sortera({
          client,
          account: connection.account,
          config,
          since: historyId,
          facts: await this.store.senderFacts(owner),
        }),
      );
    } catch (error) {
      return failed(error, needsPerson(error));
    }

    try {
      const choices = updates.mails.filter((mail) => mail.labels.length);
      await updateLabels(
        client,
        connection,
        { config, choices, automatic: true },
        this.store,
        owner,
      );
    } catch (error) {
      const writeUncertain = !rateLimited(error);
      return failed(error, writeUncertain);
    }

    try {
      const { attemptedAt: _attemptedAt, ...rest } = connection;
      await this.store.save(owner, {
        ...rest,
        historyId: updates.historyId,
        failures: 0,
        checkedAt: Date.now(),
      });
    } catch (error) {
      return failed(error, false);
    }
  }
}
