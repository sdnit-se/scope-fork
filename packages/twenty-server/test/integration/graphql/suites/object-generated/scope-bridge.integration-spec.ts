import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import gql from 'graphql-tag';
import { makeGraphqlApiRequest } from 'test/integration/graphql/utils/make-graphql-api-request.util';
import { type EntityManager } from 'typeorm';

import { type ScopeBridgeService } from 'src/engine/scope-bridge/scope-bridge.service';
import { type WorkspaceEventEmitter } from 'src/engine/workspace-event-emitter/workspace-event-emitter';
import { SEED_APPLE_WORKSPACE_ID } from 'src/engine/workspace-manager/dev-seeder/core/constants/seeder-workspaces.constant';

const MIGRATIONS = join(
  __dirname,
  '../../../../../../../crates/store/src/migrations',
);

type Container = {
  container: {
    getModules(): Map<
      string,
      { providers: Map<unknown, { name: unknown; instance: unknown }> }
    >;
  };
};

const provider = <TProvider>(name: string): TProvider => {
  for (const module of (global.app as unknown as Container).container
    .getModules()
    .values()) {
    for (const wrapper of module.providers.values()) {
      if (wrapper.name === name) {
        return wrapper.instance as TProvider;
      }
    }
  }
  throw new Error(`No provider is named ${name}`);
};

const bridge = () => provider<ScopeBridgeService>('ScopeBridgeService');

describe('the bridge from Scope writes to Twenty events', () => {
  const personId = crypto.randomUUID();
  let schema: string;

  const payload = async () => {
    const [event] = await global.testDataSource.query(
      `SELECT old_row IS NOT NULL OR new_row IS NOT NULL AS carried, bridged_at IS NOT NULL AS bridged FROM scope.event WHERE record_id = $1 AND action = 'updated' ORDER BY id DESC LIMIT 1`,
      [personId],
    );

    return event;
  };

  const writeAsScope = (jobTitle: string) =>
    global.testDataSource.transaction(async (manager) => {
      await manager.query(`SET LOCAL scope.actor = 'member'`);
      await manager.query(
        `UPDATE "${schema}".person SET "jobTitle" = $2, "updatedAt" = now(), "updatedBySource" = 'API', "updatedByName" = 'Scope' WHERE id = $1`,
        [personId, jobTitle],
      );
    });

  const delivered = async () => {
    for (let waited = 0; waited < 15000; waited += 200) {
      if ((await payload()).bridged === true) {
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    return false;
  };

  const emitted = (spy: jest.SpyInstance) =>
    spy.mock.calls.filter(
      ([batch]) => batch?.events?.[0]?.recordId === personId,
    );

  beforeAll(async () => {
    [{ databaseSchema: schema }] = await global.testDataSource.query(
      `SELECT "databaseSchema" FROM core.workspace WHERE id = $1`,
      [SEED_APPLE_WORKSPACE_ID],
    );
    await global.testDataSource.transaction(async (manager) => {
      await manager.query(`SET LOCAL search_path TO "${schema}"`);
      for (const file of readdirSync(MIGRATIONS).sort(
        (first, second) => parseInt(first, 10) - parseInt(second, 10),
      )) {
        await manager.query(readFileSync(join(MIGRATIONS, file), 'utf8'));
      }
    });
    await global.testDataSource.query(
      `INSERT INTO "${schema}".person (id, "jobTitle") VALUES ($1, 'Before the bridge')`,
      [personId],
    );
    await writeAsScope('Written by Scope');
  });

  afterAll(async () => {
    await bridge().onModuleDestroy();
    await global.testDataSource.query('DROP SCHEMA scope CASCADE');
    await global.testDataSource.query(
      `DELETE FROM "${schema}".person WHERE id = $1`,
      [personId],
    );
  });

  it('starts by itself when scope.event appears after the server started', async () => {
    expect(await delivered()).toBe(true);
  });

  it('hands Twenty the event once and clears its payload', async () => {
    const spy = jest.spyOn(
      provider<WorkspaceEventEmitter>('WorkspaceEventEmitter'),
      'emitDatabaseBatchEvent',
    );

    await writeAsScope('Written again by Scope');

    expect(await delivered()).toBe(true);
    expect(await payload()).toEqual({ carried: false, bridged: true });
    expect(emitted(spy)).toHaveLength(1);
    expect(emitted(spy)[0][0]).toMatchObject({
      objectMetadataNameSingular: 'person',
      action: 'updated',
      events: [{ properties: { updatedFields: ['jobTitle'] } }],
    });

    await global.testDataSource.query('NOTIFY scope_event');
    await new Promise((resolve) => setTimeout(resolve, 1000));

    expect(emitted(spy)).toHaveLength(1);
    spy.mockRestore();
  });

  it('emits for a Scope write the event Twenty emits for the same change', async () => {
    const spy = jest.spyOn(
      provider<WorkspaceEventEmitter>('WorkspaceEventEmitter'),
      'emitDatabaseBatchEvent',
    );
    const [{ columns }] = await global.testDataSource.query(
      `SELECT string_agg(quote_ident(column_name), ', ') AS columns FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = 'person' AND is_generated = 'NEVER'`,
      [schema],
    );
    const row = async () =>
      (
        await global.testDataSource.query(
          `SELECT to_jsonb(p) AS row FROM "${schema}".person p WHERE id = $1`,
          [personId],
        )
      )[0].row;
    const put = (manager: EntityManager, value: unknown) =>
      manager.query(
        `UPDATE "${schema}".person SET (${columns}) = (SELECT ${columns} FROM jsonb_populate_record(NULL::"${schema}".person, $2)) WHERE id = $1`,
        [personId, value],
      );

    const before = await row();
    const response = await makeGraphqlApiRequest(
      {
        query: gql`
          mutation ($id: UUID!) {
            updatePerson(
              id: $id
              data: {
                jobTitle: "Compared"
                name: { firstName: "Ada", lastName: "Lovelace" }
                emails: {
                  primaryEmail: "ada@example.com"
                  additionalEmails: ["countess@example.com"]
                }
              }
            ) {
              id
            }
          }
        `,
        variables: { id: personId },
      },
      APPLE_JANE_ADMIN_ACCESS_TOKEN,
    );

    expect(response.body.errors).toBeUndefined();

    const after = await row();

    await global.testDataSource.transaction(async (manager) => {
      await manager.query('SET LOCAL session_replication_role = replica');
      await put(manager, before);
    });
    await global.testDataSource.transaction(async (manager) => {
      await manager.query(`SET LOCAL scope.actor = 'member'`);
      await put(manager, after);
    });

    expect(await delivered()).toBe(true);

    const [twenty, bridged] = emitted(spy)
      .map(([batch]) => batch)
      .filter((batch) => batch.action === 'updated');

    spy.mockRestore();

    expect(twenty.events[0].workspaceMemberId).toBeDefined();
    expect(bridged).toStrictEqual(twenty);
  });

  it("does not wait for another record's open transaction", async () => {
    const stranger = global.testDataSource.createQueryRunner();

    await stranger.connect();
    await stranger.startTransaction();
    await stranger.query('SELECT pg_current_xact_id()');

    try {
      await writeAsScope('While a stranger holds a transaction');

      expect(await delivered()).toBe(true);
    } finally {
      await stranger.rollbackTransaction();
      await stranger.release();
    }
  });

  it('comes back by itself after losing its connection', async () => {
    const [{ killed }] = await global.testDataSource.query(
      `SELECT count(pg_terminate_backend(pid)) AS killed FROM pg_stat_activity WHERE application_name = 'scope-bridge'`,
    );

    expect(Number(killed)).toBe(1);

    await writeAsScope('After the connection was lost');

    expect(await delivered()).toBe(true);
  });
});
