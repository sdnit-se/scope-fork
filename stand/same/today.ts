// Today's Scope: the image that `main` made, on a PostgreSQL that lives in memory for as long as the trial does.
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { said, wait, type Place, type Program } from "./side.ts"

const POSTGRES = "docker.io/library/postgres:19@sha256:a3b48114862b375a73475637947e96ac529f8833eb805f85e9b3c7257e5f03e8"
const kept = `${process.env.XDG_CACHE_HOME ?? `${process.env.HOME}/.cache`}/scope-same`

/** The program out of the image of that commit, once for this machine. */
export async function image(commit: string): Promise<string> {
  const folder = `${kept}/${commit.slice(0, 12)}`
  if (existsSync(`${folder}/scope`)) return folder
  const name = `ghcr.io/sdnit-se/scope/scope:${commit}`
  await said(["docker", "pull", "--quiet", name])
  const made = await said(["docker", "create", name])
  mkdirSync(`${folder}.new`, { recursive: true })
  await said(["docker", "cp", `${made}:/usr/local/bin/.`, `${folder}.new`]); await said(["docker", "cp", `${made}:/srv/front`, `${folder}.new/front`])
  await said(["docker", "rm", made])
  await said(["mv", `${folder}.new`, folder])
  return folder
}

/** A PostgreSQL for one trial, whose clock is the trial's. */
export class Postgres {
  url = ""
  private sql!: InstanceType<typeof Bun.SQL>
  constructor(readonly name: string, readonly folder: string, readonly clock: string, readonly mover: string) {}

  async begin() {
    // In the environment it would not do: the first time PostgreSQL starts, its own script empties LD_PRELOAD.
    writeFileSync(`${this.folder}/preload`, "/clock.so\n")
    await said(["docker", "run", "--detach", "--rm", "--name", this.name, "--publish", "127.0.0.1::5432", "--memory", "3g", "--tmpfs", "/var/lib/postgresql", "--env", "POSTGRES_HOST_AUTH_METHOD=trust", "--env", "CLOCK=/clock/clock",
      "--volume", `${this.clock.replace(/\/[^/]*$/, "")}:/clock:ro`, "--volume", `${this.mover}:/clock.so:ro`, "--volume", `${this.folder}/preload:/etc/ld.so.preload:ro`, POSTGRES,
      "postgres", "-c", "fsync=off", "-c", "full_page_writes=off", "-c", "synchronous_commit=off", "-c", "wal_level=minimal", "-c", "max_wal_senders=0", "-c", "autovacuum=off", "-c", "max_connections=200", "-c", "shared_buffers=256MB"])
    this.url = `postgres://postgres@${await said(["docker", "port", this.name, "5432"])}`
    for (;;) { if (await said(["docker", "exec", this.name, "pg_isready", "--quiet", "--host", "127.0.0.1", "--username", "postgres"]).then(() => true, () => false)) break; await wait(50) }
    this.sql = new Bun.SQL(`${this.url}/postgres?sslmode=disable`, { max: 1 })
  }
  /** What a company that has been there for a while has: PostgreSQL knows how much of what there is, and does not guess. */
  async analyze(name: string) { const sql = new Bun.SQL(`${this.url}/${name}?sslmode=disable`, { max: 1 }); await sql.unsafe("VACUUM ANALYZE"); await sql.close() }
  async run(text: string) { await this.sql.unsafe(text) }
  async end() { await this.sql?.close().catch(() => {}); await said(["docker", "rm", "--force", "--volumes", this.name]).catch(() => {}) }
}

export class Today implements Program {
  what = "today's"
  private running = new Map<string, Bun.Subprocess>()
  constructor(readonly postgres: Postgres, readonly folder: string) {}

  private env(at: Place) { return { ...at.env, SCOPE_DATABASE_URL: `${this.postgres.url}/${at.name}?sslmode=disable`, SCOPE_FRONT: `${this.folder}/front` } }
  private start(at: Place) { this.running.set(at.name, Bun.spawn([`${this.folder}/scope`, "serve"], { env: { ...process.env, ...this.env(at) }, stdout: "ignore", stderr: Bun.file(`${at.folder}/log`) })) }
  private async stop(at: Place) { const one = this.running.get(at.name); one?.kill("SIGKILL"); await one?.exited }

  async begin(at: Place) { await this.postgres.run(`CREATE DATABASE ${at.name}`); this.start(at) }
  async keep(at: Place) { await this.stop(at); await this.postgres.analyze(at.name); await this.postgres.run(`ALTER DATABASE ${at.name} RENAME TO ${at.name}_kept`); await this.again(at) }
  async again(at: Place) {
    await this.stop(at)
    await this.postgres.run(`DROP DATABASE IF EXISTS ${at.name} WITH (FORCE)`)
    await this.postgres.run(`CREATE DATABASE ${at.name} TEMPLATE ${at.name}_kept`)
    this.start(at)
  }
  async key(at: Place, name: string, role: string) { return await said([`${this.folder}/scope`, "key", name, role], this.env(at)) }
  async end(at: Place) { await this.stop(at) }
}
