import { RuleTester } from 'oxlint/plugins-dev';

import { rule, RULE_NAME } from './no-data-mutation-in-fast-instance-command';

const ruleTester = new RuleTester();

const BASE =
  '/project/packages/twenty-server/src/database/commands/upgrade-version-command';

const COMMAND_FILE = `${BASE}/2-13/rename-flag.ts`;
const FAST = `@RegisteredInstanceCommand('2.13.0', 1781277453604)`;
const SLOW = `@RegisteredInstanceCommand('2.13.0', 1781277480000, { type: 'slow' })`;

ruleTester.run(RULE_NAME, rule, {
  valid: [
    // Schema changes are exactly what a fast command is for.
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query('ALTER TABLE "core"."x" ADD COLUMN IF NOT EXISTS "y" boolean NOT NULL DEFAULT true'); } }`,
    },
    // A foreign key clause contains DELETE/UPDATE but is not statement-leading DML.
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query('ALTER TABLE "core"."a" ADD CONSTRAINT "fk" FOREIGN KEY ("bId") REFERENCES "core"."b"("id") ON DELETE CASCADE ON UPDATE NO ACTION'); } }`,
    },
    // A column named "updatedAt" must not trip the UPDATE keyword.
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query('ALTER TABLE "core"."x" ADD COLUMN "updatedAt" timestamptz'); } }`,
    },
    // A read-only CTE has no data mutation.
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query(\`WITH recent AS (SELECT "id" FROM "core"."x") SELECT count(*) FROM recent\`); } }`,
    },
    // A read-only CTE that only mentions a keyword in a string is not flagged.
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query(\`WITH note AS (SELECT 'needs update later' AS msg) SELECT msg FROM note\`); } }`,
    },
    // A keyword after a parenthesis inside a string literal is not flagged.
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query(\`WITH note AS (SELECT 'reminder: (UPDATE later)' AS msg) SELECT msg FROM note\`); } }`,
    },
    // Rollback DML lives in down() and is allowed (incl. via a CTE).
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async down(q) { await q.query(\`UPDATE "core"."x" SET "y" = false WHERE "z" = true\`); } }`,
    },
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async down(q) { await q.query(\`WITH ids AS (SELECT "id" FROM "core"."x") UPDATE "core"."x" SET "y" = true\`); } }`,
    },
    // down() written as an arrow-function property is also recognized.
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { down = async (q) => { await q.query('DELETE FROM "core"."x" WHERE 1 = 1'); }; }`,
    },
    // A slow command is the correct home for a data migration.
    {
      filename: COMMAND_FILE,
      code: `${SLOW} export class C { async runDataMigration(ds) { await ds.query(\`UPDATE "core"."x" SET "y" = false\`); } }`,
    },
    // Files outside the upgrade-command tree are ignored.
    {
      filename: '/project/packages/twenty-front/src/foo.ts',
      code: `${FAST} export class C { async up(q) { await q.query(\`UPDATE "x" SET "y" = 1\`); } }`,
    },
  ],
  invalid: [
    // The incident pattern: bulk UPDATE in up().
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query(\`UPDATE "core"."fieldMetadata" SET "isUIEditable" = false WHERE "isUIReadOnly" = true\`); } }`,
      errors: [{ messageId: 'dataMutationInFastInstanceCommand' }],
    },
    // INSERT in up().
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query('INSERT INTO "core"."x" ("id") VALUES (1)'); } }`,
      errors: [{ messageId: 'dataMutationInFastInstanceCommand' }],
    },
    // DELETE in up().
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query('DELETE FROM "core"."x" WHERE "t" = 1'); } }`,
      errors: [{ messageId: 'dataMutationInFastInstanceCommand' }],
    },
    // Data mutation moved into a helper called by up() is still forbidden.
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async backfill(q) { await q.query('DELETE FROM "core"."x" WHERE 1 = 1'); } }`,
      errors: [{ messageId: 'dataMutationInFastInstanceCommand' }],
    },
    // CTE-wrapped data mutation in up().
    {
      filename: COMMAND_FILE,
      code: `${FAST} export class C { async up(q) { await q.query(\`WITH ids AS (SELECT "id" FROM "core"."x") UPDATE "core"."x" SET "y" = false\`); } }`,
      errors: [{ messageId: 'dataMutationInFastInstanceCommand' }],
    },
  ],
});
