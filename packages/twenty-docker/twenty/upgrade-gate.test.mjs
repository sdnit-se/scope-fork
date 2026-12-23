import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const POSTGRES = 'docker.io/library/postgres:16@sha256:485935f94cc7165afa896978809c37b592dc07f0a37d2c8f645f12412d0212c8';
const FINAL = { instance: '2.54.0_FinalSlowInstanceCommand_1793278636737', workspace: '2.54.0_FinalCommand_1797001798324' };
const NEW_STEP = '2.54.0_NeverShippedWorkspaceCommand_9999999999999';
const AHEAD = '2.54.0_NeverShippedSlowInstanceCommand_9999999999999';
const MIDWAY = '2.54.0_MidwayCommand_3';
const PREVIOUS = '2.50.0_PreviousFinalCommand_2';

const workspace = randomUUID(), second = randomUUID();
const active = [[workspace, 'ACTIVE']], both = [...active, [second, 'ACTIVE']];
const original = [
  [null, '2.38.0_ReshapeUsageLimitPeriodFastInstanceCommand_1788367160891', 'completed'],
  [null, '2.50.0_PreviousFinalSlowInstanceCommand_1', 'completed'],
  [workspace, PREVIOUS, 'completed'],
];
const instanceDone = [null, FINAL.instance, 'completed'], workspaceDone = [workspace, FINAL.workspace, 'completed'];
const finished = [...original, instanceDone, workspaceDone];
const old = [[null, '2.38.0_OldSlowInstanceCommand_1', 'completed'], [workspace, '2.38.0_OldCommand_2', 'completed']];

const CASES = [
  ['upgrade', 'the expected starting release', active, original],
  ['unsupported', 'final cursors over the skipped, unreshaped usage-limit shape', active, original.slice(1), { periodColumns: false }],
  ['unsupported', 'reshape recorded but the obsolete shape is still there', active, original, { periodColumns: false }],
  ['unsupported', 'reshaped columns without the reshape command', active, original.slice(1)],
  ['unsupported', 'a personal connection on a shared provider, which 2.51 would delete and revoke', active, original, { connections: [['WORKSPACE', 'USER'], ['WORKSPACE', 'WORKSPACE']] }],
  ['unsupported', 'a shared connection on a personal provider', active, original, { connections: [['USER', 'WORKSPACE']] }],
  ['unsupported', 'a ledger from before the starting release', active, old],
  ['unsupported', 'a provisioned workspace without upgrade rows', both, original],
  ['upgrade', 'an upgrade under way', active, [...original, [workspace, MIDWAY, 'completed']]],
  ['upgrade', 'a failed upgrade resumes', active, [...original, [workspace, MIDWAY, 'failed']]],
  ['current', 'upgrade finished', active, finished],
  ['upgrade', 'an image with a new final step finds the finished release behind it', active, finished, { target: { ...FINAL, workspace: NEW_STEP } }],
  ['current', 'and current once that step is recorded', active, [...finished, [workspace, NEW_STEP, 'completed']], { target: { ...FINAL, workspace: NEW_STEP } }],
  ['upgrade', 'final steps completed over an unresolved intermediate failure', active, [...original, [workspace, MIDWAY, 'failed'], instanceDone, workspaceDone]],
  ['current', 'a completed retry resolves the earlier failure', active, [...original, [workspace, MIDWAY, 'failed'], [workspace, MIDWAY, 'completed', 2], instanceDone, workspaceDone]],
  ['current', 'inactive and deleted workspaces are not provisioned', [...active, [second, 'INACTIVE'], [randomUUID(), 'ACTIVE', true]], finished],
  ['current', 'a database a newer image moved past this target', active, [...finished, [null, AHEAD, 'completed'], [workspace, NEW_STEP, 'completed']]],
  ['current', 'a workspace on a later release', active, [...finished, [workspace, '9.0.0_FutureCommand_4', 'completed']]],
  ['upgrade', 'a newer step whose latest attempt failed', active, [...finished, [null, AHEAD, 'failed']]],
  ['upgrade', "a newer instance cursor without this target's instance step", active, [...original, [null, AHEAD, 'completed'], workspaceDone]],
  ['upgrade', 'the instance ahead while the workspace is behind', active, [...original, instanceDone, [null, AHEAD, 'completed']]],
  ['current', 'a workspace created past this target', both, [...finished, [second, NEW_STEP, 'completed', 1, true]]],
  ['upgrade', 'a workspace created behind this target', both, [...finished, [second, PREVIOUS, 'completed', 1, true]]],
];

test('the upgrade gate on a real PostgreSQL', { timeout: 300000 }, async (t) => {
  const engine = ['podman', 'docker'].find((candidate) => spawnSync(candidate, ['--version']).status === 0);
  assert.ok(engine, 'podman or docker is required');
  const name = `upgrade-gate-${process.pid}`;
  const exec = (args, input = '') => spawnSync(engine,
    ['exec', '-i', '-e', 'PG_DATABASE_URL=postgres://postgres@127.0.0.1/postgres', name, ...args], { input, encoding: 'utf8' });
  const psql = (file, input) => {
    const result = exec(['psql', '-U', 'postgres', '-XtAq', '-v', 'ON_ERROR_STOP=1', '-f', file], input);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const write = (path, content) => assert.equal(exec(['sh', '-c', `mkdir -p "$(dirname ${path})" && cat > ${path}`], content).status, 0);
  const reset = (workspaces, rows, { periodColumns = true, target = FINAL, connections = [['USER', 'USER'], ['WORKSPACE', 'WORKSPACE'], [null, 'USER']] } = {}) => {
    write('/app/packages/twenty-server/dist/upgrade-target.json', JSON.stringify(target));
    psql('-', `DROP SCHEMA IF EXISTS core CASCADE; CREATE SCHEMA core;
      CREATE TYPE core."workspace_activationStatus_enum" AS ENUM ('PENDING_CREATION', 'ONGOING_CREATION', 'CREATED', 'ACTIVE', 'INACTIVE', 'SUSPENDED');
      CREATE TABLE core.workspace (id uuid PRIMARY KEY, "activationStatus" core."workspace_activationStatus_enum" NOT NULL, "deletedAt" timestamptz);
      CREATE TABLE core."upgradeMigration" (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar NOT NULL, status varchar NOT NULL,
        attempt integer NOT NULL DEFAULT 1, "executedByVersion" varchar NOT NULL, "errorMessage" text, "isInitial" boolean NOT NULL DEFAULT false,
        "workspaceId" uuid REFERENCES core.workspace(id), "createdAt" timestamptz NOT NULL);
      CREATE TABLE core."usageLimit" (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        ${periodColumns ? '"periodCount" integer, "periodUnit" varchar' : '"windowSeconds" integer, "limitValueType" varchar'});
      CREATE TABLE core."connectionProvider" (id uuid PRIMARY KEY, provider varchar, scope varchar NOT NULL);
      CREATE TABLE core."connectedAccount" (id uuid PRIMARY KEY, "connectionProviderId" uuid REFERENCES core."connectionProvider"(id), scope varchar NOT NULL);
      ${connections.map(([provider, scope]) => provider ? `WITH p AS (INSERT INTO core."connectionProvider" VALUES (gen_random_uuid(), 'google', '${provider}') RETURNING id)
        INSERT INTO core."connectedAccount" SELECT gen_random_uuid(), id, '${scope}' FROM p;` : `INSERT INTO core."connectedAccount" VALUES (gen_random_uuid(), NULL, '${scope}');`).join('\n')}
      ${workspaces.map(([id, status, deleted]) => `INSERT INTO core.workspace VALUES ('${id}', '${status}', ${deleted ? 'now()' : 'NULL'});`).join('\n')}
      ${rows.map(([id, command, status, attempt = 1, initial = false], index) => `INSERT INTO core."upgradeMigration" (name, status, attempt, "executedByVersion", "isInitial", "workspaceId", "createdAt")
        VALUES ('${command}', '${status}', ${attempt}, 'v2', ${initial}, ${id ? `'${id}'` : 'NULL'}, timestamptz '2026-09-01' + interval '${index + 1} seconds');`).join('\n')}`);
  };
  const gate = (status, says) => {
    const result = exec(['sh', '/app/upgrade-gate.sh']);
    assert.equal(result.status, status, result.stdout + result.stderr);
    assert.match(result.stdout + result.stderr, says);
  };

  t.after(() => spawnSync(engine, ['rm', '-f', name], { stdio: 'ignore' }));
  const started = spawnSync(engine, ['run', '-d', '--rm', '--name', name, '--network', 'none', '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', POSTGRES], { encoding: 'utf8' });
  assert.equal(started.status, 0, started.stderr);
  for (let attempt = 0; exec(['pg_isready', '-U', 'postgres', '-h', '127.0.0.1']).status !== 0; attempt += 1) {
    assert.ok(attempt < 60, 'PostgreSQL did not start');
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  for (const file of ['upgrade-gate.sh', 'upgrade-state.sql']) write(`/app/${file}`, readFileSync(new URL(file, import.meta.url), 'utf8'));

  gate(0, /Empty database/);
  for (const [state, why, ...database] of CASES) {
    reset(...database);
    assert.equal(psql('/app/upgrade-state.sql'), state, why);
  }

  reset(active, finished);
  gate(0, /says current/);
  reset(active, old);
  gate(1, /Unsupported upgrade starting state/);
  reset(active, original);
  const query = spawn(engine, ['exec', name, 'psql', '-U', 'postgres', '-c', 'SELECT pg_sleep(30)'], { stdio: 'ignore' });
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const asked = Date.now();
  gate(0, /says upgrade/);
  query.kill();
  assert.ok(Date.now() - asked < 5000, 'the gate waited for an open query');
  write('/app/packages/twenty-server/dist/upgrade-target.json', '');
  gate(3, /invalid input syntax for type json/);
});
