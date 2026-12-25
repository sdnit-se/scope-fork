// All of Scope in workerd before its questions are SQLite's: a database that answers from a table that is made up here. It is for measuring how
// large the program is, how long it takes to stand up and what it holds, and goes when the real one answers.
import { Company as Real } from "rim.js"

const kinds = Array.from({ length: 57 }, (_, i) => i ? `kind${i}` : "company")
const field = (n) => ({ name: `field${n}`, words: `Field number ${n}`, type: n % 5 ? "text" : "link", ...(n % 5 ? {} : { links: "company", named: "SELECT t.id, (t.name)::text AS name FROM company t WHERE t.trashed_at IS NULL AND true" }), one: false, needed: false, fixed: false, common: false, sets: true })
const kind = (name) => ({ name, words: `Records of ${name}`, single: name, label: "name", may: ["see", "make", "change", "trash"], guarded: "true", fields: [{ ...field(1), name: "name" }, ...Array.from({ length: 24 }, (_, n) => field(n + 2))] })
const row = (n) => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, name: `Company number ${n}`, field2: `post${n}@example.com`, field3: "Göteborg", field4: "A note of some length about what was said" })
const shapes = JSON.stringify(kinds.map((name) => ({ name, kind: kind(name) }))), hundred = JSON.stringify(Array.from({ length: 100 }, (_, n) => row(n)))

function database() {
  let word = null, asked = 0
  const answers = [
    [/UPDATE naming SET word/, (values) => { word = values[0]; return null }], [/SELECT word FROM naming/, () => word], [/to_regclass\('once'\)/, () => "once"], [/to_regclass\('naming'\)/, () => null],
    [/gen_random_uuid/, () => crypto.randomUUID()], [/SELECT granted\(/, () => "t"], [/WITH s AS MATERIALIZED/, () => shapes], [/p\.member, p\.name AS via/, () => JSON.stringify([{ member: row(7).id, via: "Key", roles: ["owner"], narrow: null, zone: "Europe/Stockholm", pass: "h" }])],
    [/'!' \|\|/, () => "5 SE"], [/SELECT 1 FROM once/, () => "1"], [/max\(n\)/, () => "5"], [/FROM "?company"? t/, () => hundred], [/json_agg/, () => "[]"], [/now\(\)/, () => "2026-12-25T12:00:00Z"],
  ]
  return { get asked() { return asked }, exec: (text, ...values) => { asked++; const answer = answers.find(([fits]) => fits.test(text)); const said = answer ? answer[1](values) : null; return { raw: () => ({ toArray: () => said === null ? [] : [[said]] }), columnNames: [] } } }
}

export class Company extends Real {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = database()
    this.ctx = { storage: { sql: this.sql, transactionSync: (work) => work(), setAlarm() {}, deleteAlarm() {} }, getWebSockets: () => [], acceptWebSocket() {} }
  }
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === "/anew") { this.scope = undefined; return new Response("gone") }
    if (pathname.startsWith("/instances/")) { for (let i = Number(pathname.slice(11)); i > 0; i--) new this.scope.constructor(this.sql, this.env); return new Response("made") }
    if (pathname === "/held") return Response.json({ wasm: this.scope?.door.memory.buffer.byteLength ?? 0, asked: this.sql.asked })
    return super.fetch(request)
  }
}

export default { fetch: (request, env) => env.COMPANY.get(env.COMPANY.idFromName("company")).fetch(request) }
