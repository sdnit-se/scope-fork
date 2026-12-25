// What Cloudflare counts as a row read and a row written, tried in workerd with the counters that it bills by: node cloud/prove/rows.mjs LAYOUT.sql
// The pages say that an index costs a row more for each row written. They do not say what a view, a DELETE, a foreign key, `json_each`, a sort or FTS5 cost.
import { spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"

const here = mkdtempSync(join(tmpdir(), "rows-")), workerd = process.env.WORKERD ?? join(import.meta.dirname, "../node_modules/workerd/bin/workerd")
mkdirSync(join(here, "data"))
writeFileSync(join(here, "main.js"), `
import { DurableObject } from "cloudflare:workers"
export class Rows extends DurableObject {
  async fetch(request) {
    return Response.json((await request.json()).map(([what, text, ...values]) => {
      try { const all = this.ctx.storage.sql.exec(text, ...values), n = all.toArray().length; return { what, n, read: all.rowsRead, written: all.rowsWritten } } catch (e) { return { what, why: e.message } }
    }))
  }
}
export default { fetch: (request, env) => env.ROWS.get(env.ROWS.idFromName("rows")).fetch(request) }`)
writeFileSync(join(here, "it.capnp"), `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services = [(name = "main", worker = .it), (name = "disk", disk = (path = "data", writable = true))], sockets = [(name = "http", address = "unix:socket", http = (), service = "main")]);
const it :Workerd.Worker = (modules = [(name = "main.js", esModule = embed "main.js")], compatibilityDate = "2026-12-01", durableObjectNamespaces = [(className = "Rows", uniqueKey = "rows", enableSql = true)],
  durableObjectStorage = (localDisk = "disk"), bindings = [(name = "ROWS", durableObjectNamespace = "Rows")]);`)
const child = spawn(workerd, ["serve", "it.capnp"], { cwd: here, stdio: ["ignore", "inherit", "inherit"] })
const ask = (body) => new Promise((good, bad) => {
  const it = request({ socketPath: join(here, "socket"), path: "/", method: "POST" }, (got) => { const all = []; got.on("data", (d) => all.push(d)); got.on("end", () => { const text = Buffer.concat(all).toString(); try { good(JSON.parse(text)) } catch { bad(Error(text)) } }) })
  it.on("error", bad); it.end(JSON.stringify(body))
})
for (;;) { try { await ask([]); break } catch { await new Promise((go) => setTimeout(go, 20)) } }

// The invented company in the proportions of a real one: 380 companies, 1,270 people, 6,450 notes, 9,860 links, 90 lists with 12,050 on them.
const layout = readFileSync(process.argv[2], "utf8").replace(/--.*$/gm, "").trim(), AT = "'2026-12-25T10:00:00.000000Z'"
const n = (many) => `WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${many})`
const base = { member: 0, company: 100, person: 1000, note: 10_000, list: 20_000, about: 30_000, listed: 50_000 }
const made = (kind, many, name = `'${kind} ' || i`) => ["", `${n(many)} INSERT INTO record (id, uid, kind, name, made, changed) SELECT ${base[kind]} + i, printf('%08d-0000-4000-8000-%012d', ${base[kind]} + i, i), '${kind}', ${name}, 1 + i % 500, 1 + i % 500 FROM n`]
const filled = await ask([
  ["", layout],
  ["", `${n(500)} INSERT INTO act (id, uid, at, by) SELECT i, 'act ' || i, ${AT}, 1 + i % 9 FROM n`],
  made("member", 9), ["", `${n(9)} INSERT INTO member_all (id, given, email) SELECT i, 'M' || i, 'm' || i || '@example.com' FROM n`],
  made("company", 380), ["", `${n(380)} INSERT INTO company_all (id, name) SELECT 100 + i, 'Company ' || i FROM n`],
  made("person", 1270), ["", `${n(1270)} INSERT INTO person_all (id, given, family, company) SELECT 1000 + i, 'P' || i, 'Q', 101 + i % 380 FROM n`],
  made("note", 6450), ["", `${n(6450)} INSERT INTO note_all (id, heading, sort, happened) SELECT 10000 + i, 'Note ' || i, 'note', ${AT} FROM n`],
  ["", `${n(6450)} INSERT INTO note_text (id, body) SELECT 10000 + i, 'möte om avtal och flytt av molnet nummer ' || i FROM n`],
  made("list", 90), ["", `${n(90)} INSERT INTO list_all (id, name) SELECT 20000 + i, 'List ' || i FROM n`],
  made("about", 9860, "NULL"), ["", `${n(9860)} INSERT INTO about_all (id, item, target) SELECT 30000 + i, 10001 + i % 6450, CASE i % 2 WHEN 0 THEN 1001 + (i * 7) % 1270 ELSE 101 + (i * 3) % 380 END FROM n WHERE true ON CONFLICT DO NOTHING`],
  made("listed", 12050, "NULL"), ["", `${n(12050)} INSERT INTO listed_all (id, list, person) SELECT 50000 + i, 20001 + i % 90, 1001 + (i / 90 + i * 11) % 1270 FROM n WHERE true ON CONFLICT DO NOTHING`],
  ["", `INSERT INTO search (rowid, name, text) SELECT id, heading, body FROM note_all JOIN note_text USING (id)`],
])
for (const one of filled) if (one.why) throw Error(one.why)
const total = filled.slice(1).reduce((sum, one) => sum + one.written, 0)
console.log(`Moving in: ${total} rows written for 30,119 records with their links and without their history, ${(total / 30_119).toFixed(1)} each\n`)

const tries = [
  ["a record by its number", "SELECT * FROM person WHERE id = 1005"],
  ["a record by its uid", "SELECT * FROM record WHERE uid = printf('%08d-0000-4000-8000-%012d', 1005, 5)"],
  ["100 people as they lie", "SELECT * FROM person LIMIT 100"],
  ["the same with the name of their company", "SELECT p.*, r.name FROM (SELECT * FROM person LIMIT 100) p LEFT JOIN record r ON r.id = p.company"],
  ["the same with what each has two more links to", "SELECT p.*, r.name, m.at, c.at FROM (SELECT * FROM person LIMIT 100) p LEFT JOIN record r ON r.id = p.company JOIN record o ON o.id = p.id JOIN act m ON m.id = o.made JOIN act c ON c.id = o.changed"],
  ["100 people by name, from the index", "SELECT p.* FROM record r JOIN person p ON p.id = r.id WHERE r.kind = 'person' ORDER BY lower(trim(r.name)) LIMIT 100"],
  ["100 people by family name, without an index", "SELECT * FROM person ORDER BY family, given LIMIT 100"],
  ["the last changed 100 people, from the index", "SELECT p.* FROM record r JOIN person p ON p.id = r.id WHERE r.kind = 'person' AND r.trashed = 0 ORDER BY r.changed DESC LIMIT 100"],
  ["how many people there are, by the table", "SELECT count(*) FROM person"],
  ["how many people there are, by the index", "SELECT count(*) FROM record WHERE kind = 'person' AND trashed = 0"],
  ["how many rows the table has", "SELECT count(*) FROM person_all"],
  ["how many people each company has", "SELECT company, count(*) FROM person GROUP BY company"],
  ["whether anybody has that company", "SELECT EXISTS (SELECT 1 FROM person WHERE company = 105)"],
  ["100 records, asked for by json_each", "SELECT record.* FROM json_each(?) x JOIN record ON record.id = x.value", JSON.stringify(Array.from({ length: 100 }, (_, i) => 1001 + i))],
  ["100 records, IN (SELECT .. json_each)", "SELECT * FROM record WHERE id IN (SELECT value FROM json_each(?))", JSON.stringify(Array.from({ length: 100 }, (_, i) => 1001 + i))],
  ["the notes about a company", "SELECT n.* FROM about a JOIN note n ON n.id = a.item WHERE a.target = 104 ORDER BY n.happened DESC"],
  ["search: a common word, the first 200", "SELECT rowid FROM search WHERE search MATCH ? LIMIT 200", '"flytt"'],
  ["search: a common word, all", "SELECT rowid FROM search WHERE search MATCH ?", '"flytt"'],
  ["search: a rare word", "SELECT rowid FROM search WHERE search MATCH ?", '"note 6311"'],
  ["search: a word that is not there", "SELECT rowid FROM search WHERE search MATCH ?", '"xyzzy"'],
  ["", ""],
  ["an act", `INSERT INTO act (id, uid, at, by) VALUES (900001, 'new', ${AT}, 1)`],
  ["a line in the register", "INSERT INTO record (id, uid, kind, name, made, changed) VALUES (900001, '99999999-0000-4000-8000-000000000001', 'person', 'New', 900001, 900001)"],
  ["a person", "INSERT INTO person_all (id, given, family, company) VALUES (900001, 'New', 'One', 105)"],
  ["a line of history", "INSERT INTO change (act, record) VALUES (900001, 900001)"],
  ["the search, a row", "INSERT INTO search (rowid, name, text) VALUES (900001, ' new one ', '')"],
  ["changing a field with no index", "UPDATE person_all SET family = 'Two' WHERE id = 900001"],
  ["changing a field with an index", "UPDATE note_all SET happened = '2026-12-25T11:00:00.000000Z' WHERE id = 10001"],
  ["changing a link", "UPDATE person_all SET company = 106 WHERE id = 900001"],
  ["who changed it last, in the register", "UPDATE record SET changed = 900001 WHERE id = 900001"],
  ["its name in the register", "UPDATE record SET name = 'Newer' WHERE id = 900001"],
  ["an UPDATE that changes nothing", "UPDATE person_all SET family = 'Two' WHERE id = 900001"],
  ["an UPDATE that finds nobody", "UPDATE person_all SET family = 'Two' WHERE id = 900002"],
  ["an upsert that changes", "INSERT INTO self (name, value) VALUES ('x', '1') ON CONFLICT DO UPDATE SET value = excluded.value"],
  ["the search, a row again", "INSERT OR REPLACE INTO search (rowid, name, text) VALUES (900001, ' newer one ', '')"],
  ["taking a row out of the search", "DELETE FROM search WHERE rowid = 900001"],
  ["erasing a person whom nothing leads to", "DELETE FROM record WHERE id = 900001"],
  ["erasing a person who is on lists and in notes", "DELETE FROM record WHERE id = 1005"],
  ["erasing a company", "DELETE FROM record WHERE id = 105"],
  ["1,000 rows gone at once", "DELETE FROM change"],
  ["an INSERT that is refused", "INSERT INTO record (id, uid, kind, made, changed) VALUES (1006, 'x', 'person', 1, 1)"],
  ["making an index over 6,450 rows", "CREATE INDEX for_a_try ON note_all (heading)"],
]
const width = Math.max(...tries.map(([what]) => what.length))
console.log(`${"".padEnd(width)}  answered      read   written`)
for (const one of await ask(tries.map((one) => (one[1] ? one : ["", "SELECT 1"])))) console.log(one.what ? `${one.what.padEnd(width)} ${one.why ?? `${`${one.n}`.padStart(9)} ${`${one.read}`.padStart(9)} ${`${one.written}`.padStart(9)}`}` : "")
const gone = new Promise((go) => child.on("exit", go)); child.kill(); await gone; rmSync(here, { recursive: true })
