// What the free plan gives, which Cloudflare's pages do not say of an object: how long it may reckon in one call, and what is left of a company when a day's rows are
// used up. It stands in an account of an hour (`wrangler deploy --temporary`), which is on the free plan and is nobody's.
import { DurableObject } from "cloudflare:workers"

// The clock stands still while something is reckoned, so it is told in steps and timed from outside.
const reckon = (steps) => { let x = 1; for (let i = 0; i < steps; i++) x = (Math.imul(x, 31) + i) | 0; return x }
const tried = async (what) => { try { return Response.json(await what()) } catch (e) { return Response.json({ why: `${e}`, remote: e.remote, overloaded: e.overloaded, retryable: e.retryable }, { status: 500 }) } }

export class Company extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.since = Date.now()
  }
  reckons(steps) { return { x: reckon(steps) } }
  makes() { this.sql.exec("CREATE TABLE IF NOT EXISTS t (id INTEGER PRIMARY KEY, x TEXT); CREATE TABLE IF NOT EXISTS woke (id INTEGER PRIMARY KEY, at INTEGER, x INTEGER)"); return {} }
  writes(many) { const it = this.sql.exec("WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?) INSERT INTO t (x) SELECT 'a row' FROM n", many); it.toArray(); return { written: it.rowsWritten } }
  reads() { const it = this.sql.exec("SELECT count(*) AS n FROM t"); return { n: it.one().n, read: it.rowsRead, since: this.since } }
  /** Begins anew at the next call, as after sleep. */
  falls() { this.ctx.abort("as after sleep") }
  async wakes(steps) { await this.ctx.storage.put("steps", steps); await this.ctx.storage.setAlarm(Date.now() + 1000); return {} }
  async alarm() { const steps = await this.ctx.storage.get("steps"); this.sql.exec("INSERT INTO woke (at, x) VALUES (?, 0)", Date.now()); await this.ctx.storage.sync(); this.sql.exec("UPDATE woke SET x = ? WHERE id = (SELECT max(id) FROM woke)", reckon(steps) || 1) }
  woke() { return this.sql.exec("SELECT * FROM woke ORDER BY id").toArray() }
}

export default {
  fetch(request, env) {
    const [, what, n = "0", name = "company"] = new URL(request.url).pathname.split("/"), it = env.COMPANY.getByName(name)
    if (what === "worker") return tried(() => ({ x: reckon(Number(n)) }))
    return tried(() => it[what](Number(n)))
  },
}
