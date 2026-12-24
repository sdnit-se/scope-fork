// The turn of the year comes once. This keeps what Kleer answers on a night, and plays that night again whenever somebody wants to, on copies
// that are thrown away: what the new Scope makes of it is held against what the old job made of it. Nothing is written but in those copies.
//
//     KLEER=https://api.kleer.se/v1/company/1234 KLEER_KEY_FILE=key bun kleer/nights.ts keep night.json
//
// asks Kleer for all that a night reads, within an hour of the old job at 04:30, and keeps every answer as it came. Beside it, keep a backup of
// the old records from just before and one from just after that job. What is kept is the company's bookkeeping, so it belongs where the backups
// are and nowhere near a repository.
//
//     OLD_BEFORE_URL=postgres://… OLD_AFTER_URL=postgres://… OLD_SECRET=… SETTINGS=settings.json bun kleer/nights.ts play night.json [--show]
//
// lays both backups as `move` does, has the night done on the first, and says where it differs from the second. Then it has the same night done on
// the second, where nothing may change but what the old job kept as sentences. With OLD_AFTER_URL alone it does only that. It names records by their
// ids, and with --show it says what stands in them. SETTINGS is a file with the settings by name, such as {"kleer.names": {…}, "kleer.makes_tasks":
// true}. OLD_MARKETING_URL and OLD_PAGES_URL are given as to `move`, or left out, since a night reads nothing of either. SCOPE_TRIAL_URL leads to a
// PostgreSQL for the copies, and else it is that of `try`. WORK is a folder with a build of `scope` and one of `move`, and else both are built.
import { $, SQL } from "bun"
import { writeFileSync } from "node:fs"

const [verb, file, ...more] = process.argv.slice(2), show = more[0] === "--show", root = new URL("../..", import.meta.url).pathname, env = process.env as Record<string, string>
const LISTS = [["client", "clients"], ["product", "products"], ["user", "users"], ["dimension", "dimensions"]] as const
const PLACE = "api.kleer.se/v1/company", KEY = "played", ZONE = "Europe/Stockholm"
const stop = (why: string): never => { throw why }

/** A night as Kleer answered it: what was asked, behind the address of the company, and each answer as it came. */
type Kept = { company: string; day: string; kept_at: string; said: Record<string, string> }

async function keep(file: string) {
  const at = env.KLEER?.replace(/\/$/, "") ?? stop("KLEER must be the company's address there"), key = (await Bun.file(env.KLEER_KEY_FILE ?? stop("KLEER_KEY_FILE must be set")).text()).trim()
  const kept: Kept = { company: at.split("/").pop()!, day: new Date().toLocaleDateString("sv", { timeZone: ZONE }), kept_at: new Date().toISOString(), said: {} }, off: string[] = []
  const all = async (path: string, list: string, only = "") => {
    const items: any[] = []
    for (let offset = 0; ; offset += 1000) {
      const asked = `${path}?${only}offset=${offset}&limit=1000`
      const got = await fetch(`${at}/${asked}`, { headers: { "x-token": key, "content-type": "application/json" }, signal: AbortSignal.timeout(120_000) })
      if (!got.ok) stop(`Kleer answered ${got.status} to ${path}, so nothing was kept`)
      const page = JSON.parse((kept.said[asked] = await got.text()))
      // Of a dimension that nothing stands under it says nothing at all.
      if (list === "dimension-entries" && !Object.keys(page).length) return items
      if (!Array.isArray(page[list])) stop(`Kleer's answer to ${path} has no ${list}, so nothing was kept`)
      items.push(...page[list])
      const size = page.size ?? items.length
      // It goes on for as long as whole pages come, whatever Kleer says of how many there are.
      if (page[list].length && (page[list].length >= 1000 || offset + 1000 < size)) continue
      console.log(`${path}: ${items.length} of ${size}`)
      if (items.length !== size) off.push(path)
      return items
    }
  }
  for (const [path, list] of LISTS) for (const one of await all(path, list)) if (path === "dimension") await all(`dimension/${one.id}/entry`, "dimension-entries")
  const invoices = await all("client/invoice", "client-invoices", `filter=certified&invoiceDateLower=2019-01-01&invoiceDateUpper=${kept.day.slice(0, 4)}-12-31&ignoreFiles=1&`)
  if (!invoices.length) stop("Kleer gave no invoices, so nothing was kept")
  writeFileSync(file, JSON.stringify(kept), { mode: 0o600 })
  if (off.length) stop(`Kleer gave another number than it said of ${off.join(", ")}. All of it is kept as it came, but Scope refuses a night with fewer. Keep the night once more in a few minutes. If it is so again, Kleer means something else by its size, and server/kleer/books.blood has to go by that.`)
}

async function play() {
  const work = (await $`mktemp -d`.text()).trim(), admin = env.SCOPE_TRIAL_URL ?? "postgres://postgres@127.0.0.1:29019/postgres?sslmode=disable", base = new SQL(admin, { max: 1 }), made: string[] = []
  const children: ReturnType<typeof Bun.spawn>[] = [], secret = "a word that is long enough for this one", bin = env.WORK ?? work
  const kept: Kept = await Bun.file(file).json(), day = kept.day
  // It gives each answer once more to the very same question, and to no other.
  const kleer = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: ({ url, headers }) => {
    if (headers.get("x-token") !== KEY || headers.get("content-type") !== "application/json") return new Response("{}", { status: 401 })
    const said = kept.said[url.split(`/${PLACE}/${kept.company}/`)[1] ?? ""]
    return new Response(said, { status: said === undefined ? 404 : 200 })
  } })
  try {
    if (!env.SCOPE_TRIAL_URL) await $`${root}/try postgres`
    if (!env.WORK) for (const [main, name] of [["scope.main", "scope"], ["moving.main", "move"]]) await $`cd ${root} && ./try blood build --dev ${main} -o ${work}/${name}`.quiet()
    const settings = await Bun.file(env.SETTINGS ?? stop("SETTINGS must be a file")).json()
    const empty = async (name: string) => {
      const db = `night_${name}_${Date.now()}`
      await base.unsafe(`CREATE DATABASE ${db}`); made.push(db)
      return admin.replace(/\/[^/?]*(\?|$)/, `/${db}$1`)
    }
    /** One of the old program's other databases with nothing in it, as `try` makes it for the tests. */
    const silent = async (name: string) => {
      const url = await empty(name), db = new SQL(url, { max: 1 })
      for (const one of ["trial", "!(trial)"]) for (const sql of [...new Bun.Glob(`move/${one}/${name}.sql`).scanSync(root)].sort()) await db.unsafe(await Bun.file(root + sql).text())
      await db.end()
      return url
    }
    // No file is brought along, since that takes long.
    const others = { OLD_FILES: "", OLD_MARKETING_URL: env.OLD_MARKETING_URL ?? await silent("marketing"), OLD_PAGES_URL: env.OLD_PAGES_URL ?? await silent("pages") }

    /** A copy with one of the backups laid in it, in which nothing rests any more. */
    const copy = async (name: string, from: string) => {
      const url = await empty(name), vars = { ...env, ...others, SCOPE_DATABASE_URL: url, SCOPE_SECRET: secret, SCOPE_ADDRESS: "https://crm.example.test" }
      await $`${bin}/scope settle`.env(vars).quiet()
      const sql = new SQL(url, { max: 1 })
      await sql.unsafe(`BEGIN; SELECT set_config('scope.who', '{"via":"a night played again"}', true); UPDATE setting SET value = to_jsonb('${settings.zone ?? ZONE}'::text) WHERE name = 'zone'; COMMIT`)
      await $`${bin}/move lay once`.env({ ...vars, OLD_DATABASE_URL: from }).quiet()
      await sql.unsafe("DO $$ DECLARE one text; BEGIN FOR one IN SELECT c.relname FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid WHERE t.tgname = 'copied' LOOP EXECUTE format('ALTER TABLE %I DISABLE TRIGGER copied', one); END LOOP; DELETE FROM resting; END $$")
      return { sql, vars }
    }
    const night = async ({ sql, vars }: Awaited<ReturnType<typeof copy>>) => {
      const port = 20_000 + Math.floor(Math.random() * 12_000), at = `http://127.0.0.1:${port}`
      const key = (await $`${bin}/scope key nights owner`.env(vars).quiet().text()).trim()
      // The copy holds real addresses and keys. Nothing leaves this machine without TLS, and here it trusts nobody.
      const server = Bun.spawn([`${bin}/scope`, "serve"], { env: { ...vars, SCOPE_OUTSIDE: `http://127.0.0.1:${kleer.port}`, SCOPE_LISTEN: `127.0.0.1:${port}`, SSL_CERT_FILE: "/dev/null", SSL_CERT_DIR: "/dev/null" }, stdout: "ignore", stderr: "ignore" })
      children.push(server)
      for (let i = 0; i < 300 && !(await fetch(`${at}/readyz`).then((r) => r.ok, () => false)); i++) await Bun.sleep(50)
      const act = async (does: string, input: unknown) => {
        const got = await fetch(`${at}/do`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ steps: [{ do: does, with: input }] }) }), said: any = await got.json()
        return got.ok ? said : stop(`${does}: ${said.sentence}`)
      }
      const fill = async (name: string, set: unknown) => { const [one] = await sql`SELECT id FROM setting WHERE name = ${name}`; await act("change", { changes: [{ kind: "setting", id: one?.id ?? stop(`There is no setting called ${name}`), set }] }) }
      for (const [name, value] of Object.entries(settings)) if (name !== "zone") await fill(name, { value })
      await fill("kleer", { value: kept.company, secret: KEY })
      const left = (await act("kleer.night", { day })).later[0].id
      for (;;) {
        const [job] = await sql`SELECT answer IS NOT NULL AS done, trouble, tries FROM call WHERE id = ${left}`
        if (job.done) break
        if (job.trouble && job.trouble !== "It has not come to an end.") stop(`The night was not done: ${job.trouble}`)
        await Bun.sleep(100)
      }
      server.kill(); await server.exited
      return (await sql`SELECT n.*, c.call FROM night n JOIN change c ON c.record = n.id ORDER BY n.made_at DESC LIMIT 1`)[0]
    }
    const said = (n: any) => console.log(`${n.invoices} invoices, ${n.paired} of ${n.customers} customers paired, ${JSON.parse(typeof n.unpaired === "string" ? n.unpaired : JSON.stringify(n.unpaired)).length} invoiced ones are nobody's, ${n.unmatched} references are nobody's, ${n.changed} changes${n.unknown?.length ? `. Nobody has said what these are: ${n.unknown.join(", ")}` : ""}`)
    let off = 0
    const tell = (what: string, lines: string[]) => { off += lines.length; console.log(`${what}: ${lines.length ? `${lines.length} differ` : "the same"}`); for (const line of show ? lines : lines.slice(0, 20)) console.log(`  ${line}`) }

    const after = await copy("after", env.OLD_AFTER_URL ?? stop("OLD_AFTER_URL must be set"))
    if (env.OLD_BEFORE_URL) {
      const before = await copy("before", env.OLD_BEFORE_URL), old = new SQL(env.OLD_AFTER_URL, { max: 1 })
      console.log(`The night to ${day} on what was there before the old job:`)
      said(await night(before))
      for (const [what, question] of Object.entries(HELD)) tell(what, differing(await before.sql.unsafe(question), await after.sql.unsafe(question)))
      const [{ schema }] = await old`SELECT "databaseSchema" AS schema FROM core.workspace WHERE "deletedAt" IS NULL AND "databaseSchema" <> ''`
      tell("what is owed", differing(await before.sql.unsafe(OWED), await old.unsafe(SENTENCES.replace("{schema}", `"${schema}"`))))
      await old.end()
    }
    console.log(`The same night on what the old job left:`)
    const again = await night(after)
    said(again)
    const changed = await after.sql`SELECT c.kind || ' ' || c.record AS key, k AS field, c.was -> k AS was, c.now -> k AS now FROM change c, jsonb_object_keys(c.now) k WHERE c.call = ${again.call} AND c.kind <> 'night' AND k NOT IN ('unpaid', 'unpaid_count', 'overdue', 'overdue_count', 'overdue_since') ORDER BY 2, 1`
    tell("what it changed, but for what is owed", changed.map((one: any) => `${one.key} ${one.field}${show ? `: ${JSON.stringify(one.was)} became ${JSON.stringify(one.now)}` : ""}`))
    console.log(off ? `${off} differences.` : "Both made the same of it.")
    process.exitCode = off ? 1 : 0
  } finally {
    for (const child of children) { child.kill(); await child.exited }
    kleer.stop(true)
    for (const db of made) await base.unsafe(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`)
    await base.end(); await $`rm -rf ${work}`
  }
}

/** Two answers to one question, row by row and field by field. */
function differing(here: any[], there: any[]) {
  const out: string[] = [], other = new Map(there.map((row) => [row.key, row])), seen = new Set<string>()
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
  for (const row of here) {
    const old = other.get(row.key); seen.add(row.key)
    if (!old) { out.push(`${row.key} is only in the new${show ? `: ${JSON.stringify(row)}` : ""}`); continue }
    for (const field of Object.keys(row)) if (!same(row[field], old[field])) out.push(`${row.key} ${field}${show ? `: ${JSON.stringify(row[field])} and not ${JSON.stringify(old[field])}` : ""}`)
  }
  for (const row of there) if (!seen.has(row.key)) out.push(`${row.key} is only in the old${show ? `: ${JSON.stringify(row)}` : ""}`)
  return out
}

// Asked of both copies. Amounts are in whole hundredths, and what holds several is in order, or the same would look like another.
const HELD: Record<string, string> = {
  companies: `SELECT id::text AS key, customer, kleer_said, array(SELECT unnest(kleer_numbers) ORDER BY 1) AS kleer_numbers, (invoiced_this_year).amount::float8, (invoiced_last_year).amount::float8 AS last_year, (invoiced_three_months).amount::float8 AS three_months, trend::float8, last_invoice::text, array(SELECT unnest(buys) ORDER BY 1) AS buys,
    invoiced_via, (brokered_this_year).amount::float8 AS brokered, (brokered_last_year).amount::float8 AS brokered_before, brokered_for, pays_after::float8 FROM company WHERE trashed_at IS NULL ORDER BY 1`,
  people: "SELECT id::text AS key, last_ordered::text FROM person WHERE trashed_at IS NULL ORDER BY 1",
  deals: "SELECT id::text AS key, (invoiced_since_won).amount::float8, months_since_won::float8 FROM deal WHERE trashed_at IS NULL ORDER BY 1",
  months: "SELECT concat_ws(' ', company, month, area) AS key, (amount).amount::float8 FROM month WHERE trashed_at IS NULL ORDER BY 1",
  assignments: "SELECT md5(key) AS key, name, role, area, via, company::text, state, since::text, last::text, trashed_at IS NOT NULL AS trashed FROM assignment ORDER BY 1",
  tasks: "SELECT concat_ws(' ', md5(t.title), t.owner, (SELECT string_agg(a.target::text, ' ') FROM about a WHERE a.item = t.id AND a.trashed_at IS NULL)) AS key, count(*)::int FROM task t WHERE t.trashed_at IS NULL GROUP BY 1 ORDER BY 1",
}

const OWED = `SELECT id::text AS key, floor((unpaid).amount + 0.5)::float8 AS unpaid, unpaid_count::int, floor((overdue).amount + 0.5)::float8 AS overdue, overdue_count::int, overdue_since::text FROM company WHERE trashed_at IS NULL ORDER BY 1`

/** What the old job wrote as `12 500 kr · 2 fakturor, äldsta förföll 2026-11-30`. */
const SENTENCES = `SELECT id::text AS key, regexp_replace(substring(unpaid FROM '^(.*) kr'), '[^0-9-]', '', 'g')::float8 AS unpaid, substring(unpaid FROM '· ([0-9]+)')::int AS unpaid_count,
  regexp_replace(substring(overdue FROM '^(.*) kr'), '[^0-9-]', '', 'g')::float8 AS overdue, substring(overdue FROM '· ([0-9]+)')::int AS overdue_count, substring(overdue FROM '([0-9-]{10})$') AS overdue_since FROM {schema}.company WHERE "deletedAt" IS NULL ORDER BY 1`

try {
  if (verb === "keep" && file && !more.length) await keep(file)
  else if (verb === "play" && file && (show || !more.length)) await play()
  else stop("usage: nights.ts keep FILE, or nights.ts play FILE [--show]")
} catch (e: any) {
  console.error(e?.stderr?.toString() || e)
  process.exitCode = 1
}
process.exit()
