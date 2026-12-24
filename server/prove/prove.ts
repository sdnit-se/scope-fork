// The whole program, tried from outside: killed at any moment, frozen, attacked, run twice on one database, and upgraded while it works.
// `check.sh` starts it with three builds: this release, the next one, and a next one that an older cannot work beside. Each part is a program
// of its own, and four go at a time, the longest first.
import { $, SQL } from "bun"
import { createCipheriv, createHash, createHmac, randomBytes } from "node:crypto"
import { connect, Refused, type Id } from "../client/scope.ts"

const container = "scope-trials-19", dir = process.env.WORK!, only = process.argv[2], alone = process.env.PART, ports = Number(process.env.PORTS)
let admin = "postgres://postgres@127.0.0.1:29019/postgres?sslmode=disable"
const [scope, next, breaking] = ["scope", "next", "breaking"].map((name) => `${dir}/${name}`)
const url = (db: string) => admin.replace(/\/postgres\?/, `/${db}?`)
let root = new SQL(admin, { max: 2 })
const wait = (ms: number) => new Promise((go) => setTimeout(go, ms))
const until = async (holds: () => Promise<boolean> | boolean, ms = 15_000) => {
  for (const end = Date.now() + ms; Date.now() < end; await wait(25)) if (await holds()) return true
  return false
}
const id = () => crypto.randomUUID()

let failed = 0, passed = 0
const is = (what: string, holds: boolean, more: unknown = "") => {
  holds ? passed++ : failed++
  console.log(holds ? "ok  " : "FAIL", what, typeof more === "string" ? more : JSON.stringify(more))
}
const parts: { name: string; seconds: number }[] = []
/** `seconds` is about how long it takes. */
const part = async (name: string, seconds: number, work: () => Promise<void>) => {
  if (alone === undefined) { if (!only || name.includes(only)) parts.push({ name, seconds }); return }
  if (name !== alone) return
  const start = Date.now()
  await work().catch((e) => is(name, false, String(e?.stack ?? e)))
  for (const one of running) await one.end()
  for (const db of made) await root.unsafe(`DROP DATABASE IF EXISTS ${db} WITH (FORCE)`)
  console.log(`— ${name}: ${((Date.now() - start) / 1000).toFixed(0)} s`)
}

/** A port that nobody else on this machine is using, below those that the system hands out by itself. Trials that run side by side take theirs
 * from a stretch each, or one could take it between another's look and its server's start, and be asked in the place of that server. */
function free() {
  for (;;) {
    const port = ports + Math.floor(Math.random() * 5_000)
    try { Bun.listen({ hostname: "127.0.0.1", port, socket: { data() {} } }).stop(true); return port } catch {}
  }
}
const running = new Set<Awaited<ReturnType<typeof serve>>>()
const made: string[] = []
const fresh = async () => {
  // With the second after which the tests may throw it away, if this program does not come so far as to do it.
  const db = `prove_${Math.floor(Date.now() / 1000) + 600}_${id().replaceAll("-", "")}`
  await root.unsafe(`CREATE DATABASE ${db} STRATEGY file_copy`)
  made.push(db)
  return db
}
const env = (db: string, more = {}) => ({ ...process.env, SCOPE_DATABASE_URL: url(db), SCOPE_SECRET: "a sealing word that is long enough to be one", SCOPE_ADDRESS: "https://crm.example.test", ...more })

/** A PostgreSQL for this part alone, beside the one that everybody shares and in the same container. */
async function alone_with_postgres() {
  const place = `/var/lib/postgresql/${id()}`, port = 20_000 + Math.floor(Math.random() * 10_000)
  const said = (script: string) => $`docker exec --user postgres ${container} bash -ec ${script}`.quiet()
  const all = `$(head -1 ${place}/postmaster.pid)`
  await said(`initdb --auth trust ${place}; echo host all all all trust >> ${place}/pg_hba.conf; pg_ctl start -w -D ${place} -l ${place}/log -o "-p ${port} -c listen_addresses=* -c fsync=off -c max_connections=300"`)
  const host = (await $`docker inspect --format {{.NetworkSettings.Networks.bridge.IPAddress}} ${container}`.text()).trim()
  admin = `postgres://postgres@${host}:${port}/postgres?sslmode=disable`
  root = new SQL(admin, { max: 2 })
  const signal = (name: string) => said(`main=${all}; ${name === "STOP" ? "kill -STOP $main; " : ""}kill -${name} $main $(cat /proc/$main/task/$main/children)`)
  return { freeze: () => signal("STOP"), thaw: () => signal("CONT"), restart: () => said(`pg_ctl restart -w -m fast -D ${place} -l ${place}/log`), kill: (pid: number) => said(`kill -9 ${pid}`), end: () => said(`pg_ctl stop -m immediate -D ${place}; rm -r ${place}`) }
}

/** A server on a port of its own, waited for unless `ready` is false. */
async function serve(db: string, program = scope, ready = true, more: Record<string, string> = {}, at = free()) {
  const base = `http://127.0.0.1:${at}`, log = `${dir}/logs/${at}.log`
  const child = Bun.spawn([program, "serve"], { env: env(db, { SCOPE_LISTEN: `127.0.0.1:${at}`, ...more }), stdout: "ignore", stderr: Bun.file(log) })
  const server = {
    base, child, db,
    log: () => Bun.file(log).text(),
    cells: async () => (await $`pgrep -P ${child.pid}`.nothrow().quiet().text()).trim().split("\n").filter(Boolean),
    ready: () => fetch(`${base}/readyz`, { signal: AbortSignal.timeout(3_000) }).then((r) => r.ok, () => false),
    end: async (signal: NodeJS.Signals = "SIGTERM") => {
      running.delete(server)
      child.kill(signal)
      const slow = setTimeout(() => child.kill("SIGKILL"), 20_000)
      await child.exited
      clearTimeout(slow)
      return child.exitCode
    },
  }
  running.add(server)
  if (ready && !(await until(server.ready))) throw new Error(`it does not start: ${await server.log()}`)
  return server
}
const key = async (db: string, name = "owner", role = "owner") => (await $`${scope} key ${name} ${role}`.env(env(db)).quiet().text()).trim()

/** A database with a server, an owner's key and a way to look for oneself. */
async function company(program = scope) {
  const db = await fresh(), server = await serve(db, program), token = await key(db)
  const c = { db, server, token, sql: new SQL(url(db), { max: 3 }), owner: connect(server.base, token) }
  return { ...c, seller: connect(server.base, await key(db, "seller", "seller")) }
}

/** One call with no second try, and how long it took. */
async function call(base: string, token: string, steps: unknown[], more = {}) {
  const start = performance.now()
  const got = await fetch(`${base}/do`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ steps, ...more }) }).then(async (r) => ({ status: r.status, text: await r.text() }), (e) => ({ status: 0, text: String(e) }))
  return { ...got, ms: performance.now() - start }
}

/** Saves a task again and again, and says how that went. */
async function saving(base: string, token: string, ms: number) {
  const took: number[] = [], no: string[] = []
  for (const end = Date.now() + ms; Date.now() < end; await wait(50)) {
    const one = await call(base, token, [{ do: "change", with: { changes: [{ kind: "task", id: id(), make: true, set: { title: "x" } }] } }])
    one.status === 200 ? took.push(one.ms) : no.push(one.text)
  }
  took.sort((a, b) => a - b)
  return { good: took.length, no: no.length, slowest: took.at(-1) ?? 0, said: `${took.length} saved, ${no.length} refused, middle ${took[took.length >> 1]?.toFixed(0)} ms, slowest ${took.at(-1)?.toFixed(0)} ms ${no[0] ?? ""}` }
}

const setting = async (owner: ReturnType<typeof connect>, name: string, set: any) => owner.set("setting", (await owner.find("setting", { fields: ["name"], where: { field: "name", is: name } })).rows[0].id, set)
const mailed = async (owner: ReturnType<typeof connect>, port: number) => { await setting(owner, "mail", { value: `smtps://u@localhost:${port}`, secret: "hush" }); await setting(owner, "mail.from", { value: "crm@example.test" }); await setting(owner, "mail.pause", { value: 0 }) }

/** Writes letters as Scope does, since no role may. */
const write = async (server: { db: string; base: string }, subjects: string[], ids = subjects.map(id), token?: string) => connect(server.base, token ?? await key(server.db, "inside", "scope")).change(subjects.map((subject, i) => (
  { kind: "letter", id: ids[i], make: true, set: { subject, recipient: "kund@example.test", content: JSON.stringify({ text: "Hej" }), goes_by: "letter.send" } as any })))

/** The website, and what a visitor sends through it. */
const WEBSITE = "s".repeat(42)
const website = (owner: ReturnType<typeof connect>) => owner.change([
  { kind: "setting", id: id(), make: true, set: { name: "form.key.site-1", secret: WEBSITE } }, { kind: "form", id: id(), make: true, set: { name: "Kontakt", source: "site:contact", sort: "contact", state: "active", makes_people: true } },
])
async function visitor(base: string, visit: string, fields: unknown, occurredAt = new Date().toISOString()) {
  const body = JSON.stringify({ submissionId: visit, sourceFormId: "site:contact", occurredAt, fields }), t = Math.floor(Date.now() / 1000)
  const mark = new Bun.CryptoHasher("sha256", WEBSITE).update(`${t}.${body}`).digest("hex")
  return (await fetch(`${base}/marketing/intake/v1/submissions`, { method: "POST", headers: { "x-scope-key": "site-1", "x-scope-signature": `t=${t},v1=${mark}` }, body })).status
}

/** Callers who each make three tasks a call, until they are told to stop. */
function crowd(bases: string[], token: string, how = 8) {
  const answered: string[] = [], refused: Record<string, number> = {}
  let going = true
  const all = Promise.all(Array.from({ length: how }, async (_, i) => {
    const s = connect(bases[i % bases.length], token)
    while (going) {
      const call = id()
      try {
        await s.change([0, 1, 2].map((n) => ({ kind: "task", id: id(), make: true, set: { title: `${call} ${n}` } })), { id: call })
        answered.push(call)
      } catch (e) {
        const why = e instanceof Refused ? e.refusal.sentence : String(e)
        refused[why] = (refused[why] ?? 0) + 1
        await wait(20)
      }
    }
  }))
  /** Until so much has been answered that it says something, which takes a slow machine longer. */
  const busy = () => until(async () => answered.length > 60, 20_000)
  return {
    busy,
    stop: async () => { await busy(); going = false; await all },
    /** Nothing that was answered is missing, and nothing is half there or there twice. */
    check: async (sql: SQL, what: string, most = Infinity) => {
      const rows = await sql`SELECT split_part(title, ' ', 1) AS call, count(*) AS n FROM task GROUP BY 1`
      const there = new Map(rows.map((r: any) => [r.call, Number(r.n)]))
      const missing = answered.filter((call) => there.get(call) !== 3).length, half = rows.filter((r: any) => Number(r.n) !== 3).length
      const no = Object.values(refused).reduce((a, b) => a + b, 0)
      is(what, answered.length > 20 && missing === 0 && half === 0 && no <= most, `${answered.length} answered, ${no} refused, ${missing} missing, ${half} half there ${no ? JSON.stringify(refused) : ""}`)
    },
  }
}

await $`mkdir -p ${dir}/logs`

await part("starting", 22, async () => {
  const db = await fresh()
  const three = await Promise.all([serve(db), serve(db), serve(db)])
  is("three programs that start at once on an empty database all come up", (await Promise.all(three.map((s) => s.ready()))).every(Boolean))
  let came = 0
  for (let i = 0; i < 15; i++) {
    const cut = await fresh(), one = await serve(cut, scope, false)
    await wait(20 + Math.random() * 450)
    await one.end("SIGKILL")
    const again = await serve(cut)
    if (await again.ready()) came++
    await again.end()
    await root.unsafe(`DROP DATABASE ${cut} WITH (FORCE)`)
  }
  is("a first start that is killed at a random moment does not stand in the way of the second", came === 15, `${came} of 15`)
  const bad = Bun.spawnSync([scope, "serve"], { env: { ...env(db), SCOPE_SECRET: "too short" } }), said = bad.stderr.toString()
  is("a wrong environment stops the start with its name and never its value", bad.exitCode === 1 && said.includes("SCOPE_SECRET must be") && !said.includes("too short"))
  // A copy without a word of where things go would write to the company's customers.
  const unsaid = Bun.spawnSync([scope, "serve"], { env: { ...env(db), SCOPE_OUTSIDE: "" } }), shut = await serve(db, scope, true, { SCOPE_OUTSIDE: "nowhere" })
  is("where everything outside leads is told, and never left empty", unsaid.exitCode === 1 && unsaid.stderr.toString().includes("SCOPE_OUTSIDE is nowhere, or") && (await shut.log()).includes("outside leads to nowhere") && (await three[0].log()).includes("outside leads to the world"))
})

await part("the client", 8, async () => {
  const { db, server, sql, owner, token } = await company()
  const [deal, acme] = [id(), id()]
  await owner.change([{ kind: "company", id: acme, make: true, set: { name: "Acme" } }, { kind: "deal", id: deal, make: true, set: { name: "First", company: acme } }])
  let shown: any, at = 0
  const stop = owner.watch(() => owner.find("deal", { fields: ["name", "company"] }), (now) => { shown = now; at = performance.now() })
  await until(() => !!shown)
  await wait(300)
  const other = connect(server.base, await key(db, "other")), waits: number[] = []
  for (let i = 0; i < 30; i++) {
    const start = performance.now()
    await other.set("deal", deal, { name: `Heard ${i}` })
    await until(() => shown.rows[0].name === `Heard ${i}`, 3_000)
    waits.push(at - start)
    await wait(15)
  }
  waits.sort((a, b) => a - b)
  is("a colleague's list shows a change", waits[29] < 1_000, `middle ${waits[15].toFixed(0)} ms, slowest ${waits[29].toFixed(0)} ms after the press`)
  await other.set("company", acme, { name: "Acme AB" })
  is("and the new name of what it links to", await until(() => shown.rows[0].company?.name === "Acme AB", 3_000))
  await sql.begin(async (tx) => {
    await tx`SELECT set_config('scope.who', '{"via":"Kim"}', true)`
    await tx`UPDATE deal SET name = 'By hand'`
  })
  is("also when the change came past the program", await until(() => shown.rows[0].name === "By hand", 3_000))
  stop()
  const as = (origin: string) => fetch(`${server.base}/do`, { method: "POST", headers: { cookie: `__Host-twenty-session=${session}`, "content-type": "application/json", origin }, body: '{"steps":[{"do":"me"}]}' }).then((r) => r.status)
  // A session belongs to a colleague, which a key does not.
  const hand = (work: (tx: any) => Promise<unknown>) => sql.begin(async (tx) => { await tx`SELECT set_config('scope.who', '{"via":"Kim"}', true)`; await work(tx) })
  const [session, short, left] = ["long", "short", "left"].map((name) => `sess_${name}_${id()}`), [mia, bo] = [id(), id()]
  await hand(async (tx) => {
    await tx`INSERT INTO member (id, given, email) VALUES (${mia}, 'Mia', 'mia@example.test'), (${bo}, 'Bo', 'bo@example.test')`
    for (const [one, member, ends] of [[session, mia, new Date("2700-01-01")], [short, mia, new Date(Date.now() + 4_000)], [left, bo, null]] as const) await tx`INSERT INTO pass (id, hash, member, ends_at) VALUES (${id()}, encode(sha256(convert_to(${one}, 'UTF8')), 'hex'), ${member}, ${ends})`
  })
  is("a session counts on our own pages only", await as("https://evil.test") === 403 && await as("https://crm.example.test") === 200)
  // Each has a page open, and one is open by a key. A page ends with what let it in.
  const open = async (headers: Record<string, string>) => {
    const page = { words: "", over: 0 }, live = await fetch(`${server.base}/live`, { headers })
    void (async () => { for await (const part of live.body!.pipeThrough(new TextDecoderStream())) page.words += part; page.over = Date.now() })().catch(() => {})
    return page
  }
  const [hers, brief, his] = await Promise.all([session, short, left].map((one) => open({ cookie: `__Host-twenty-session=${one}` }))), ours = await open({ authorization: `Bearer ${token}` }), began = Date.now()
  await owner.set("deal", deal, { name: "Both hear" })
  is("a page that is open hears of what happens", await until(() => [hers, brief, his, ours].every((page) => page.words.includes("deal")), 3_000))
  await hand((tx) => tx`UPDATE member SET left_at = now() WHERE id = ${bo}`)
  is("it ends when its colleague leaves", await until(() => !!his.over, 2_000) && !hers.over && !brief.over)
  is("and when the session has run out by itself", await until(() => !!brief.over, 6_000) && !hers.over && brief.over - began > 2_000, `${brief.over - began} ms`)
  const ended = Date.now()
  await hand((tx) => tx`UPDATE pass SET ends_at = now() WHERE member = ${mia}`)
  is("and when somebody ends it, while the others stay", await until(() => !!hers.over, 3_000) && !ours.over, `${Date.now() - ended} ms`)
  const asked = Date.now()
  await server.end()
  is("a page that is open does not hold up the end of the program", !!ours.over && Date.now() - asked < 5_000, `${Date.now() - asked} ms`)
})

await part("killing cells", 5, async () => {
  const { server, sql, token } = await company(), many = crowd([server.base], token)
  let kills = 0
  for (let i = 0; i < 40; i++) {
    await wait(100)
    const cells = await server.cells()
    if (cells.length) { await $`kill -9 ${cells[Math.floor(Math.random() * cells.length)]}`.nothrow().quiet(); kills++ }
  }
  await many.stop()
  await many.check(sql, `${kills} cells are killed in four seconds, and the callers hardly notice`, 8)
  is("the gate is the same process", server.child.exitCode === null && await server.ready())
})

await part("many who write in the same fields", 6, async () => {
  const { server, sql, token } = await company(), deals = [id(), id(), id()], people = Array.from({ length: 6 }, () => connect(server.base, token))
  await people[0].change(deals.map((one) => ({ kind: "deal", id: one, make: true, set: { name: "Everybody's", place: 0 } })))
  const added = Object.fromEntries(deals.map((one) => [one, 0]))
  let going = true, moved = 0, kills = 0
  const all = people.map(async (me) => {
    while (going) {
      const deal = deals[Math.floor(Math.random() * deals.length)], call = id()
      const saw = await me.find("deal", { fields: ["place"], where: { field: "id", is: deal } }).then(({ rows }) => rows[0]?.place, () => undefined)
      if (typeof saw !== "number") continue
      // Until it is known how it ended, and sometimes twice at once.
      for (let known = false; !known; ) {
        const add = () => me.set("deal", deal, { place: saw + 1 }, { place: saw }, { id: call }).then(() => "done", (e) => (e as Refused).refusal?.code)
        const said = await Promise.all(Math.random() < 0.3 ? [add(), add()] : [add()])
        known = said.includes("done") || said.includes("moved")
        if (said.includes("done")) added[deal]++
        else if (known) moved++
      }
    }
  })
  for (; kills < 25; kills++) {
    await wait(120)
    const cells = await server.cells()
    if (cells.length) await $`kill -9 ${cells[Math.floor(Math.random() * cells.length)]}`.nothrow().quiet()
  }
  going = false
  await Promise.all(all)
  const there = await sql`SELECT d.id, place::int AS place, (SELECT count(*)::int FROM change c WHERE c.record = d.id AND c.was IS NOT NULL) AS lines FROM deal d`
  is("nobody writes over what they have not seen, and each change is done once", there.every((one: any) => one.place === added[one.id] && one.lines === added[one.id]) && moved > 0, `${Object.values(added).join(" + ")} changes, ${moved} times somebody else was first, ${kills} cells killed`)
})

await part("what stands on the screens", 14, async () => {
  const { db, server, token } = await company(), me = connect(server.base, token)
  const at = Number(new URL(server.base).port), some = <T>(all: T[]) => all[Math.floor(Math.random() * all.length)]
  const [companies, people] = [Array.from({ length: 6 }, id), Array.from({ length: 12 }, id)]
  await me.change(companies.map((one, n) => ({ kind: "company", id: one, make: true, set: { name: `Company ${n}` } })))
  await me.change(people.map((one, n) => ({ kind: "person", id: one, make: true, set: { given: "Person", family: `${n}`, company: some(companies) } })))
  const asks: [string, any][] = [
    ["find", { kind: "person", fields: ["name", "company", "responsible", "latest"], order: ["company", "name"] }], ["find", { kind: "company", fields: ["name", "people", "sort"], where: { field: "sort", is: ["public", "telecom"] } }],
    ["find", { kind: "person", fields: ["name"], where: { field: "company.sort", not: "public" } }], ["find", { kind: "company", fields: ["name"], trashed: true }],
    ["total", { kind: "person", by: "company" }], ["total", { kind: "person", by: "company.sort" }], ["total", { kind: "company", by: "sort", figures: [{ works: "filled", field: "city" }] }], ...companies.map((record): [string, any] => ["timeline", { record }]),
  ]
  // Each on a page of its own, as different people have them.
  const shown = asks.map(() => undefined as any), pages = asks.map(() => connect(server.base, token))
  const stops = asks.map(([does, input], n) => pages[n].watch(() => pages[n].act(does as any, input).then(({ answer }) => answer as any), (answer) => { shown[n] = answer }))
  let going = true, done = 0
  const busy = Promise.all(Array.from({ length: 4 }, async () => {
    while (going) {
      const change = some<any>([
        { kind: "company", id: some(companies), set: { sort: some(["public", "private", null]), city: some(["Lund", null]) } }, { kind: "company", id: some(companies), trash: Math.random() < 0.4 }, { kind: "person", id: some(people), set: { company: some(companies) } },
        { kind: "company", id: some(companies), set: { name: `Company ${id().slice(0, 4)}` } }, { kind: "person", id: some(people), set: { given: id().slice(0, 4) } },
      ])
      await me.change([change]).then(() => done++, () => wait(20))
    }
  }))
  for (let i = 0; i < 25; i++) { await wait(100); const cells = await server.cells(); if (cells.length) await $`kill -9 ${some(cells)}`.nothrow().quiet() }
  await server.end("SIGKILL")
  await wait(700)
  await serve(db, scope, true, {}, at)
  await wait(1_500)
  going = false
  await busy
  const wrong = async () => {
    const out: string[] = []
    for (const [n, [does, input]] of asks.entries()) { const { answer } = await me.act(does as any, input); if (JSON.stringify(answer) !== JSON.stringify(shown[n])) out.push(`${does} ${JSON.stringify(input)}`) }
    return out
  }
  let left: string[] = []
  await until(async () => (left = await wrong()).length === 0, 10_000)
  is("after cells and the whole program were killed, every open page shows what is so", left.length === 0 && done > 15, `${done} changes, ${asks.length} open questions ${left.join("; ")}`)
  stops.forEach((stop) => stop())
})

await part("killing the whole program", 6, async () => {
  const { db, server, sql, token } = await company(), many = crowd([server.base], token)
  await many.busy()
  await server.end("SIGKILL")
  const left = async () => Number((await sql`SELECT count(*) AS n FROM pg_stat_activity WHERE datname = ${db} AND application_name = 'scope'`)[0].n)
  is("its cells end with it", await until(async () => await left() === 0, 5_000))
  await many.stop()
  await many.check(sql, "what was answered is there, and nothing is half there")
  const again = await serve(db), more = crowd([again.base], token)
  await more.busy()
  const code = await again.end("SIGTERM")
  await more.stop()
  is("asked to stop, it finishes what is in hand and leaves with 0", code === 0, `it left with ${code}`)
  await more.check(sql, "and nothing that it answered is missing")
})

await part("forms that come while the program goes down", 12, async () => {
  const { db, server, sql, owner } = await company()
  await website(owner)
  let now = server, left = 100
  // The website sends the same once more until it has an answer.
  const send = async (n: number) => {
    const at = new Date().toISOString(), one = { email: `v${n}@example.test`, name: `Visitor ${n}` }
    return until(async () => [200, 202].includes(await visitor(now.base, `visit-${n}`, one, at).catch(() => 0)), 30_000)
  }
  const answered = Promise.all(Array.from({ length: 6 }, async () => { let all = true; while (left > 0) all = await send(left--) && all; return all }))
  for (const signal of ["SIGKILL", "SIGTERM", "SIGKILL"] as const) {
    await wait(400)
    await now.end(signal)
    now = await serve(db)
  }
  const all = await answered, count = async () => (await sql`SELECT count(*)::int AS sent, count(*) FILTER (WHERE state = 'open')::int AS open, (SELECT count(*)::int FROM person) AS people FROM submission`)[0]
  is("every one of a hundred is answered in the end, and is stored once", all && (await count()).sent === 100, JSON.stringify(await count()))
  is("and each becomes one person, whatever was cut off", await until(async () => { const c = await count(); return c.open === 100 && c.people === 100 }, 60_000), JSON.stringify(await count()))
})

await part("a frozen database", 28, async () => {
  const postgres = await alone_with_postgres()
  const { server, sql, token } = await company(), many = crowd([server.base], token)
  await many.busy()
  await postgres.freeze()
  const start = Date.now()
  const said = await connect(server.base, token).act("me", {}).then(() => "answered", (e) => e.refusal?.code)
  const took = Date.now() - start
  const alive = await fetch(`${server.base}/healthz`, { signal: AbortSignal.timeout(1_000) }).then((r) => r.status, () => 0)
  const ready = await fetch(`${server.base}/readyz`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.status, () => 0)
  await postgres.thaw()
  is("a caller gets a clear no in time", said === "busy" && took < 45_000, `${(took / 1000).toFixed(1)} s, with two more tries by the client`)
  is("it is alive and not ready", alive === 200 && ready === 503)
  const thaw = Date.now()
  is("it works again by itself", await until(server.ready), `${Date.now() - thaw} ms after the thaw`)
  await wait(1_000)
  await many.stop()
  await many.check(sql, "nothing that was answered is lost")
  await postgres.restart()
  const down = Date.now()
  is("so it does when PostgreSQL is started again", await until(server.ready, 30_000), `${Date.now() - down} ms`)
  await until(() => root`SELECT 1`.then(() => true, () => false))
  const again = crowd([server.base], token)
  await again.busy()
  // It is asked while they work, and may meet a moment between two of them.
  let pid = 0
  await until(async () => (pid = (await root`SELECT pid FROM pg_stat_activity WHERE datname = ${server.db} AND application_name = 'scope' LIMIT 1`)[0]?.pid ?? 0) > 0)
  await postgres.kill(pid)
  await wait(3_000)
  await again.stop()
  await until(() => root`SELECT 1`.then(() => true, () => false))
  await again.check(sql, "PostgreSQL crashes in the middle of it, and nothing that was answered is missing")
  await server.end()
  await postgres.end()
  made.length = 0
})

await part("hostile input", 8, async () => {
  const { server, sql, token, owner } = await company(), headers = { authorization: `Bearer ${token}`, "content-type": "application/json" }
  const task = id()
  await owner.make("task", { title: "Innocent" }, task)
  const calm = (async () => {
    let ok = 0
    for (let i = 0; i < 100; i++) { await owner.find("task", { fields: ["title"] }).then(() => ok++, () => {}); await wait(20) }
    return ok
  })()
  const does = (name: string, input: string) => `{"steps":[{"do":"${name}","with":${input}}]}`
  const change = (set: string, kind = "task", one = task, make = false) => does("change", `{"changes":[{"kind":"${kind}","id":"${one}","make":${make},"set":${set}}]}`)
  const bodies = [
    "", "null", "[]", "{", '{"steps":null}', '{"steps":[{"do":1}]}', `{"steps":${"[".repeat(100_000)}`, does("find", '{"all":['.repeat(20_000)),
    does("find", '{"kind":"task","where":{"field":"title","has":"\\u0000"}}'), does("find", '{"kind":"task\\" UNION SELECT","fields":["a"]}'), does("find", '{"kind":"task","fields":["title; DROP TABLE task"]}'),
    does("find", `{"kind":"task","where":{"field":"title","is":"'; DROP TABLE task; --"}}`), does("find", '{"kind":"task","limit":18446744073709551615}'), does("find", '{"kind":"task","limit":-1}'),
    does("find", '{"kind":"task","where":{"field":"due","from":"99999999999d"}}'), does("find", `{"kind":"task","after":"${id()}","order":["-title","title","-due"]}`), does("find", '{"kind":"deal","where":{"field":"chance","is":1e999}}'),
    does("find", `{"kind":"task","where":${'{"all":['.repeat(400)}{"field":"title","is":"x"}${"]}".repeat(400)}}`), does("search", `{"words":"${"a & | ! ( ) :* ".repeat(500)}"}`), does("undo", `{"call":"${id()}"}`),
    change('{"chance":1e99999}', "deal", id(), true), change(`{"chance":${"9".repeat(5_000)}}`, "deal", id(), true), change(`{"id":"${id()}"}`), change('{"made_at":"2020-01-01T00:00:00Z"}'), change('{"trashed_at":null}'),
    change(`{"title":"${"x".repeat(20_000)}"}`), change('{"kind":"x"}', "record"), change('{"steps":"x"}', "call"), change("[]"), change('{"title":{"$gt":""}}'), change('{"title":"\\ud800"}', "task", id(), true),
    '{"steps":[{"do":"calls.tidy"}]}', '{"steps":[{"do":"letter.send","with":{"letter":"x"}}]}', '{"steps":[{"do":"form.take","with":{}}]}', "ÿþ".repeat(100),
  ]
  const codes = await Promise.all(bodies.map((body) => fetch(`${server.base}/do`, { method: "POST", headers, body }).then(async (r) => ({ status: r.status, said: (await r.text()).slice(0, 80) }), (e) => ({ status: 0, said: String(e) }))))
  const faults = codes.map((c, i) => ({ ...c, body: bodies[i].slice(0, 90) })).filter((c) => c.status === 0 || c.status >= 500)
  is(`${bodies.length} calls that no screen would send get an answer and not a fault`, faults.length === 0, faults.length ? faults : "")
  const raw = (text: string, hold = 1_500) => new Promise<string>((done) => {
    let got = ""
    const end = () => done(got)
    Bun.connect({ hostname: "127.0.0.1", port: Number(new URL(server.base).port), socket: { open: (s) => { s.write(text); setTimeout(() => { s.end(); end() }, hold) }, data: (_, d) => { got += d.toString() }, close: end, error: end } }).catch(end)
  })
  const lines = await Promise.all([
    "GET / HTTP/9.9\r\n\r\n", "\0\0\0\0", "POST /do HTTP/1.1\r\nHost: x\r\nContent-Length: -5\r\n\r\n", "POST /do HTTP/1.1\r\nHost: x\r\nContent-Length: 5\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n", `GET /${"a".repeat(20_000)} HTTP/1.1\r\nHost: x\r\n\r\n`,
    `GET / HTTP/1.1\r\nHost: x\r\n${Array.from({ length: 200 }, (_, i) => `x-${i}: y\r\n`).join("")}\r\n`, "GET /../../etc/passwd HTTP/1.1\r\nHost: x\r\n\r\n", "GET /%2e%2e/%2e%2e/etc/passwd HTTP/1.1\r\nHost: x\r\n\r\n", "POST /do HTTP/1.1\r\nHost: x\r\nContent-Length: 99999999999\r\n\r\n",
  ].map((text) => raw(text)))
  is("broken HTTP is refused", lines.every((l) => l === "" || /^HTTP\/1\.1 (4|5)\d\d/.test(l)) && !lines.join("").includes("root:"), lines.map((l) => l.slice(9, 12) || "-").join(" "))
  const slow = Array.from({ length: 200 }, () => raw("POST /do HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n\r\n{", 7_000))
  await wait(500)
  is("two hundred strangers who stop in the middle keep nobody out", await owner.act("me", {}).then(() => true, () => false))
  await Promise.all(slow)
  is("a colleague worked on all the while", await calm === 100)
  const [{ title }] = await sql`SELECT title FROM task WHERE id = ${task}`, log = await server.log()
  is("nothing was changed, the gate never stopped, and the log holds no key", title === "Innocent" && server.child.exitCode === null && !log.includes(token), `${(log.match(/a cell was lost/g) ?? []).length} cells lost`)
})

/** How the jobs have gone that were tried. */
const jobs = async (sql: SQL) => (await sql`SELECT count(*) FILTER (WHERE answer IS NOT NULL) AS done, count(*) FILTER (WHERE answer IS NULL AND began IS NOT NULL) AS unsure FROM call WHERE timer IS NULL AND tries > 0`)[0]

/** A mail server with TLS that takes everything, counts it, and is a little slow about it. One that is `silent` takes a guest and says nothing. */
function post(slow = 5, silent = false) {
  const got = new Map<string, number>()
  const listener = Bun.listen<{ rest: string; body: boolean }>({
    hostname: "127.0.0.1", port: 0, tls: { cert: Bun.file(process.env.SSL_CERT_FILE!), key: Bun.file(`${process.env.SSL_CERT_FILE}.key`) },
    socket: {
      open(s) { s.data = { rest: "", body: false }; if (!silent) s.write("220 hello\r\n") },
      async data(s, bytes) {
        if (silent) return
        s.data.rest += bytes.toString()
        if (s.data.body) {
          if (!s.data.rest.endsWith("\r\n.\r\n")) return
          const subject = /^Subject: (.*)\r$/m.exec(s.data.rest)![1]
          got.set(subject, (got.get(subject) ?? 0) + 1)
          s.data = { rest: "", body: false }
          await wait(slow)
          s.write("250 taken\r\n")
          return
        }
        for (let end = s.data.rest.indexOf("\r\n"); end >= 0; end = s.data.rest.indexOf("\r\n")) {
          const line = s.data.rest.slice(0, end)
          s.data.rest = s.data.rest.slice(end + 2)
          if (line === "DATA") { s.data.body = true; s.write("354 go on\r\n") } else if (line === "QUIT") { s.write("221 bye\r\n"); s.end() } else {
            s.write(line.startsWith("EHLO") ? "250-here\r\n250 AUTH PLAIN\r\n" : line.startsWith("AUTH") ? "235 in\r\n" : "250 ok\r\n")
          }
        }
      },
    },
  })
  return { got, port: listener.port, stop: () => listener.stop(true) }
}

await part("a new word", 5, async () => {
  const { db, server, sql, owner } = await company(), mail = post(), old = env(db).SCOPE_SECRET, now = "the word that comes after it, just as long"
  await mailed(owner, mail.port)
  const inside = await key(db, "inside", "scope"), sends = async (one: Parameters<typeof write>[0], subject: string) => {
    await write(one, [subject], [id()], inside)
    return until(() => mail.got.has(subject), 3_000)
  }
  const token = await key(db), secret = (base: string, text: string) => call(base, token, [{ do: "change", with: { changes: [{ kind: "setting", id: id(), make: true, set: { name: id(), secret: text } }] } }])
  is("a letter goes with the password that is sealed", await sends(server, "First"))
  // The new one is up before the old one goes, as in production.
  const both = await serve(db, scope, true, { SCOPE_SECRET: now, SCOPE_SECRET_BEFORE: old }), late = await secret(server.base, "too late")
  is("with a new word beside the old one everything is sealed again", /"sealed again","fields":\{"count":\d+,"lost":0\}/.test(await both.log()) && await sends(both, "Second"))
  is("the program that has only the old one steps aside, so nothing is sealed with it any more", late.status === 503 && late.text.includes("sealed with another word"), late.text)
  // Whoever has the word that leaked could otherwise go on saying yes for a colleague.
  const kim = id(), proof = id(), sealed = async (word: string) => {
    const nonce = randomBytes(12), cipher = createCipheriv("aes-256-gcm", createHmac("sha256", "scope: sealed fields").update(word).digest(), nonce).setAAD(Buffer.from("yes"))
    const yes = { until: Math.floor(Date.now() / 1000) + 60, member: kim, name: "Agent", looks: false, client: "c", back: "https://agent.test", challenge: createHash("sha256").update(proof).digest("base64url"), chance: id() }
    const code = Buffer.concat([nonce, cipher.update(JSON.stringify(yes)), cipher.final(), cipher.getAuthTag()]).toString("base64url")
    return (await fetch(`${both.base}/oauth/token`, { method: "POST", body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: "c", code_verifier: proof }) })).status
  }
  await connect(both.base, token).change([{ kind: "member", id: kim, make: true, set: { given: "Kim", email: "kim@example.test" } }])
  const [with_new, with_old] = [await sealed(now), await sealed(old)]
  is("what somebody seals with the old one counts for nothing", with_new === 200 && with_old === 400, [with_new, with_old])
  await server.end()
  await both.end()
  const after = await serve(db, scope, true, { SCOPE_SECRET: now })
  is("and the old one is needed no more", await sends(after, "Third") && (await secret(after.base, "in time")).status === 200)
  await after.end()
  const thief = await serve(db, scope, false)
  is("nor does it start anything", await until(() => thief.child.exitCode !== null) && thief.child.exitCode === 1 && (await thief.log()).includes("sealed with another word than SCOPE_SECRET"))
  mail.stop()
})

await part("two copies and their jobs", 11, async () => {
  const { db, server, sql, owner, token } = await company(), mail = post()
  await mailed(owner, mail.port)
  const second = await serve(db)
  await write(server, Array.from({ length: 300 }, (_, i) => `Letter ${i}`))
  let kills = 0
  for (let i = 0; i < 12; i++) {
    await wait(150)
    const cells = [...await server.cells(), ...await second.cells()]
    await $`kill -9 ${cells[Math.floor(Math.random() * cells.length)]}`.nothrow().quiet()
    kills++
  }
  await second.end("SIGKILL")
  const settled = await until(async () => {
    await sql`UPDATE call SET due = now() WHERE due IS NOT NULL AND timer IS NULL AND began IS NULL`
    const now = await jobs(sql)
    return Number(now.done) + Number(now.unsure) >= 300
  }, 90_000)
  await wait(500)
  const now = await jobs(sql), sent = Number((await sql`SELECT count(*) AS n FROM letter WHERE sent_at IS NOT NULL`)[0].n), twice = [...mail.got.values()].filter((n) => n > 1).length
  is(`300 letters go out through two copies while ${kills} cells and one copy are killed: none twice`, settled && twice === 0, `${sent} marked sent, ${mail.got.size} arrived, ${now.unsure} that a person has to look at`)
  is("each is marked sent or waits for a person, and none is forgotten", sent + Number(now.unsure) === 300 && sent <= mail.got.size)
  const both = await serve(db), many = crowd([server.base, both.base], token)
  await wait(2_000)
  await many.stop()
  await many.check(sql, "two copies take calls side by side", 0)
  mail.stop()
})

await part("a lock that somebody holds", 9, async () => {
  const { server, sql, owner, token } = await company(), mail = post(), many = crowd([server.base], token, 3)
  await mailed(owner, mail.port)
  await write(server, Array.from({ length: 60 }, (_, i) => `Letter ${i}`))
  const lists: number[] = []
  await sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(7305)`
    for (let i = 0; i < 40; i++) { const start = performance.now(); await owner.find("letter", { fields: ["subject"] }); lists.push(performance.now() - start); await wait(150) }
  })
  await wait(1_500)
  await many.stop()
  is("for six seconds nobody can write, and reading goes on", Math.max(...lists) < 500, `the slowest list took ${Math.max(...lists).toFixed(0)} ms`)
  await many.check(sql, "writers wait, and lose nothing")
  await until(async () => { await sql`UPDATE call SET due = now() WHERE due IS NOT NULL AND timer IS NULL AND began IS NULL`; return Number((await jobs(sql)).done) >= 60 }, 60_000)
  const now = await jobs(sql)
  is("a letter that had gone when the lock came is still marked sent", Number(now.done) === 60 && Number(now.unsure) === 0 && mail.got.size === 60, now)
  mail.stop()
})

await part("a slow world", 32, async () => {
  const { server, sql, owner, token } = await company(next), any = owner as any, heard: string[] = []
  const harbour = Bun.serve({ hostname: "127.0.0.1", port: 0, idleTimeout: 60, async fetch(r) {
    const path = new URL(r.url).pathname
    heard.push(path)
    await wait(path === "/slow" ? 18_000 : 200)
    return new Response("ahoy")
  } })
  const url = `http://127.0.0.1:${harbour.port}`
  const asked = await any.act("boat.ask", { url: `${url}/ask` })
  is("a question that does no harm is answered while one waits", asked.answer.said === "ahoy")
  const same = Array.from({ length: 20 }, (_, i) => ({ id: id(), path: `/tell${i}` }))
  for (const one of same) await Promise.all([1, 2].map(() => call(server.base, token, [{ do: "boat.tell", with: { url: url + one.path } }], { id: one.id })))
  await until(() => same.every((one) => heard.includes(one.path)))
  await wait(500)
  is("of 20 calls that came twice at the same moment, each reached the other side once", same.every((one) => heard.filter((path) => path === one.path).length === 1))
  const boat = id(), start = Date.now()
  await any.make("boat", { name: "Vera" }, boat)
  const trip = await any.act("boat.trip", { url: `${url}/slow`, boat })
  is("what takes long is left as a job, and says so at once", trip.answer === null && trip.later.length === 1 && Date.now() - start < 3_000)
  await until(() => heard.includes("/slow"))
  const under = (await owner.act("jobs", {})).answer.jobs.find((job) => job.does === "boat.trip" && job.state === "under way")
  const dropped = await owner.act("job.drop", { job: under?.id ?? id() }).then(() => "dropped", (e) => e.refusal.code)
  is("while it lasts it is under way and nobody can turn it", !!under && dropped === "busy", dropped)
  await website(owner)
  const silent = post(0, true)
  await mailed(owner, silent.port)
  await write(server, Array.from({ length: 6 }, (_, i) => `L${i}`))
  await wait(500)
  const came = Date.now()
  const said = await visitor(server.base, "visit-0001", { email: "asa@example.test", name: "Åsa", message: "a\u0000b" })
  const sorted = await until(async () => (await sql`SELECT 1 FROM submission WHERE state = 'open'`).length === 1)
  is("a mail server that says nothing and a harbour that takes long hold up no visitor", said === 202 && sorted && Date.now() - came < 3_000, `${Date.now() - came} ms`)
  await until(async () => Number((await sql`SELECT trips FROM boat WHERE id = ${boat}`)[0].trips ?? 0) > 0, 30_000)
  await wait(1_000)
  is("what took longer than the first pause was asked once and counted once", heard.filter((path) => path === "/slow").length === 1 && Number((await sql`SELECT trips FROM boat WHERE id = ${boat}`)[0].trips) === 1)
  is("a round that lacks a setting leaves nothing behind", (await sql`SELECT 1 FROM call WHERE timer = 'boat.pilot'`).length <= 2)
  silent.stop()
  const slow = post(4_000), letter = id()
  await mailed(owner, slow.port)
  await write(server, ["Offer"], [letter])
  await until(async () => { await sql`UPDATE call SET due = now() - interval '1 day' WHERE steps::text LIKE ${`%${letter}%`} AND due IS NOT NULL AND tries = 0`; return slow.got.has("Offer") }, 60_000)
  const settle = await owner.act("letter.settle", { letter, arrived: false }).then(() => "settled", (e) => e.refusal.code)
  await until(async () => (await sql`SELECT 1 FROM letter WHERE id = ${letter} AND sent_at IS NOT NULL`).length === 1)
  is("a letter that is on its way cannot be settled and goes once", settle === "busy" && slow.got.get("Offer") === 1, settle)
  slow.stop()
  harbour.stop(true)
})

await part("nobody shuts the others out", 40, async () => {
  const { server, sql, owner, token } = await company(), sven = await key(server.db, "Sven", "seller"), tove = await key(server.db, "Tove", "seller")
  await website(owner)
  await sql.begin(async (tx) => {
    await tx`SELECT set_config('scope.who', '{"via":"import"}', true)`
    await tx`INSERT INTO note (id, heading, body) SELECT gen_random_uuid(), 'n' || n, repeat('lorem ipsum ', 200) FROM generate_series(1, 6500) n`
  })
  const quiet = await saving(server.base, sven, 2_000)
  let going = true
  const flood = (many: number, work: () => Promise<unknown>) => { going = true; return Promise.all(Array.from({ length: many }, async () => { while (going) await work().catch(() => wait(50)) })) }
  const strangers = flood(120, () => fetch(`${server.base}/marketing/intake/v1/submissions`, { method: "POST", headers: { "x-scope-key": "site-1", "x-scope-signature": "t=1,v1=00" }, body: "{}" }).then((r) => r.arrayBuffer()))
  await wait(500)
  const meanwhile = await saving(server.base, sven, 5_000)
  going = false
  await strangers
  is("120 strangers with unsigned forms refuse nobody a save", meanwhile.no === 0 && meanwhile.good > 20, `${meanwhile.said}; when it was quiet: ${quiet.said}`)
  const heavy = (n: number) => ({ any: Array.from({ length: n }, (_, i) => ({ field: "body", has: `zz${i}` })) })
  const asking = flood(80, () => call(server.base, tove, [{ do: "find", with: { kind: "note", fields: ["heading"], where: heavy(300) } }]))
  await wait(1_000)
  const answers = []
  for (let i = 0; i < 15; i++) { answers.push(await call(server.base, sven, [{ do: "me" }])); await wait(200) }
  going = false
  is("nor does one key that asks 80 heavy questions at once", answers.every((a) => a.status === 200), `the slowest answer to somebody else took ${Math.max(...answers.map((a) => a.ms)).toFixed(0)} ms`)
  await asking
  const looking = flood(4, () => call(server.base, tove, [{ do: "change", with: { changes: [{ kind: "note", where: heavy(170), set: { heading: "x" } }] } }], { id: id(), preview: true }))
  await wait(300)
  const saved = await saving(server.base, sven, 10_000)
  going = false
  await looking
  is("nor one that looks at a heavy change over and over", saved.no === 0 && saved.good >= 3, saved.said)
  // Sessions of the old program that are not known here yet may come any moment, and strangers can make some up.
  const sessions = Array.from({ length: 8 }, () => `sess_${id()}`), brought = (some: string[]) => sql.begin(async (tx) => {
    await tx`SELECT set_config('scope.who', '{"rule":"move"}', true)`
    for (const one of some) await tx`INSERT INTO pass (id, hash, member) SELECT ${id()}, encode(sha256(convert_to(${one}, 'UTF8')), 'hex'), id FROM member LIMIT 1`
  })
  await owner.make("member", { given: "Mia", email: "mia@example.test" })
  await brought(sessions.slice(0, 6))
  await sql`INSERT INTO resting VALUES ('colleagues', now())`
  const me = async (session: string) => { const start = performance.now(), { status } = await fetch(`${server.base}/do`, { method: "POST", headers: { cookie: `__Host-twenty-session=${session}`, "content-type": "application/json", origin: "https://crm.example.test" }, body: '{"steps":[{"do":"me"}]}' }); return { status, ms: performance.now() - start } }
  const made_up = flood(30, () => me(id()))
  await wait(500)
  const first = []
  for (const one of sessions.slice(0, 6)) first.push(await me(one))
  going = false
  await made_up
  is("nor thirty who make up sessions that might still come", first.every((a) => a.status === 200 && a.ms < 1_000), first.map((a) => `${a.status} in ${a.ms.toFixed(0)} ms`).join(", "))
  const early = await Promise.all(sessions.slice(6).map(me))
  await brought([sessions[6]])
  await wait(1_600)
  is("one that does come is asked to wait a moment and is in, and one that does not is signed out", early.every((a) => a.status === 503) && (await me(sessions[6])).status === 200 && (await me(sessions[7])).status === 401)
})

await part("large answers and slow readers", 17, async () => {
  const { server, owner, token } = await company(), sven = await key(server.db, "Sven", "seller"), tove = await key(server.db, "Tove", "seller")
  const memory = async () => Number((await Bun.file(`/proc/${server.child.pid}/status`).text()).match(/VmRSS:\s+(\d+)/)![1]) / 1024
  for (let i = 0; i < 20; i++) await owner.make("note", { heading: `large ${i}`, body: "x".repeat(1_000_000) })
  const large = (limit: number) => ({ do: "find", with: { kind: "note", fields: ["body"], order: ["-made_at"], limit } })
  const whole = await call(server.base, token, [large(14)]), over = await call(server.base, token, [large(18)])
  is("an answer of 14 MB comes whole, and a larger one is refused with a sentence", whole.status === 200 && JSON.parse(whole.text).answers[0].rows.length === 14 && over.status === 400 && over.text.includes("Ask for fewer rows"), over.text.slice(0, 120))
  const body = JSON.stringify({ steps: [large(14)] }), net = await import("node:net"), before = await memory()
  const slow = Array.from({ length: 60 }, () => { const s = net.connect(Number(new URL(server.base).port), "127.0.0.1", () => s.write(`POST /do HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${tove}\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n${body}`)); s.on("error", () => {}); s.pause(); return s })
  let most = 0, small = 0
  for (let i = 0; i < 60; i++) { most = Math.max(most, await memory()); if ((await call(server.base, sven, [{ do: "me" }])).status === 200) small++; await wait(200) }
  slow.forEach((s) => s.destroy())
  is("sixty readers who do not read cost the gate little, and others are answered", most < 420 && small > 56 && server.child.exitCode === null, `${before.toFixed(0)} MB before, ${most.toFixed(0)} MB at most, ${small} of 60 answered`)
})

await part("a large file in and out", 12, async () => {
  const { server, token } = await company(), sven = await key(server.db, "Sven", "seller")
  const memory = async () => Number((await Bun.file(`/proc/${server.child.pid}/status`).text()).match(/VmRSS:\s+(\d+)/)![1]) / 1024
  const PART = 1_048_576, size = 300 * PART + 17, on = id(), file = id(), headers = { authorization: `Bearer ${sven}` }
  const bytes = (n: number) => new Uint8Array(Math.min(PART, size - n * PART)).fill(n % 251 + 1)
  const seller = connect(server.base, sven), before = await memory()
  await seller.make("company", { name: "Fjäll" }, on)
  await seller.make("file", { name: "film.bin" }, file)
  let most = 0, slowest = 0, busy = true
  const others = (async () => { while (busy) { const one = await call(server.base, token, [{ do: "change", with: { changes: [{ kind: "task", id: id(), make: true, set: { title: "x" } }] } }]); slowest = Math.max(slowest, one.status === 200 ? one.ms : 1e6); most = Math.max(most, await memory()); await wait(50) } })()
  let start = Date.now(), next = 0, bad = 0
  await Promise.all([0, 1, 2].map(async () => { while (next * PART < size) { const n = next++; if (!(await fetch(`${server.base}/file/${file}/${n}`, { method: "POST", headers, body: bytes(n) })).ok) bad++ } }))
  await seller.act("file.done", { id: file, on, size, picture: false })
  const sent = Date.now() - start
  start = Date.now()
  const hash = new Bun.CryptoHasher("sha256"), same = new Bun.CryptoHasher("sha256")
  for await (const some of (await fetch(`${server.base}/file/${file}`, { headers })).body!) hash.update(some)
  for (let n = 0; n * PART < size; n++) same.update(bytes(n))
  busy = false; await others
  is("300 MB come in and go out the same while others save, and the gate keeps little of them", bad === 0 && hash.digest("hex") === same.digest("hex") && most < before + 120 && slowest < 2_000, `in ${sent} ms, out ${Date.now() - start} ms, slowest save ${slowest.toFixed(0)} ms, ${before.toFixed(0)} MB before and ${most.toFixed(0)} MB at most`)
  const some = await fetch(`${server.base}/file/${file}`, { headers: { ...headers, range: `bytes=${PART - 2}-${3 * PART}` } }), got = new Uint8Array(await some.arrayBuffer())
  is("a player gets the piece it asks for", some.status === 206 && got.length === 2 * PART + 3 && got[0] === 1 && got[2] === 2 && some.headers.get("content-range") === `bytes ${PART - 2}-${3 * PART}/${size}`)
  const top = await fetch(`${server.base}/file/${file}`, { method: "HEAD", headers })
  is("and whoever asks for the head alone hears how much there is", top.headers.get("content-length") === String(size) && top.headers.get("accept-ranges") === "bytes")
  const slow = Array.from({ length: 30 }, () => fetch(`${server.base}/file/${file}`, { headers }))
  const started = await Promise.all(slow), well = await call(server.base, token, [{ do: "me" }])
  is("thirty who take a file and stop reading cost a part each, and others are answered", started.every((r) => r.ok) && well.status === 200 && (await memory()) < before + 250, `${(await memory()).toFixed(0)} MB`)
  for (const r of started) await r.body!.cancel()
  const last = await fetch(`${server.base}/file/${file}`, { headers: { ...headers, range: `bytes=0-${24 * PART - 1}` } }), stopping = wait(100).then(() => server.end())
  let came = 0
  for await (const one of last.body!) { came += one.length; await wait(1) }
  is("what has begun goes out whole when the program is asked to stop", came === 24 * PART && (await stopping) === 0, `${came} of ${24 * PART} bytes`)
  const again = await serve(server.db)
  await connect(again.base, token).act("erase", { id: on })
  is("it is gone with its record", (await fetch(`${again.base}/file/${file}`, { headers })).status === 404 && Number((await new SQL(url(server.db))`SELECT count(*) AS n FROM part`)[0].n) === 0)
})

await part("an upgrade while people work", 20, async () => {
  const { db, server, sql, token, owner } = await company()
  await owner.change(Array.from({ length: 300 }, (_, i) => ({ kind: "company", id: id(), make: true, set: { name: `Company ${i}` } })))
  const field = (await sql`SELECT id FROM field WHERE kind = 'company' AND name = 'city'`)[0].id as Id
  await owner.set("field", field, { words: "Ort" })
  let lists = 0, no = 0, going = true
  const readers = Promise.all(Array.from({ length: 4 }, async () => {
    const s = connect(server.base, token)
    while (going) await s.act("find", { kind: "company", order: ["name"] }).then(() => lists++, () => no++)
  }))
  const many = crowd([server.base], token, 4)
  await wait(500)
  const start = Date.now(), newer = await serve(db, next), took = Date.now() - start
  await many.busy()
  await many.stop()
  going = false
  await readers
  await many.check(sql, "nobody who saves meets the upgrade", 0)
  is("nor does anybody who reads", no === 0, `${lists} lists, ${no} refused, the new program was up after ${took} ms`)
  const words = Object.fromEntries((await sql`SELECT name, words FROM field WHERE kind = 'company' AND name IN ('city', 'street')`).map((r: any) => [r.name, r.words]))
  is("what somebody had reworded stays, and the rest is improved", words.city === "Ort" && words.street === "Street and number", words)
  await (connect(newer.base, token) as any).make("boat", { name: "Vera" })
  is("the older program sees the new kind at once", (await (owner as any).find("boat", { fields: ["name"] })).rows[0].name === "Vera")
  const slow = await serve(db, breaking, false), began = Date.now()
  is("a step that takes eleven seconds is done the first time", await until(slow.ready, 40_000) && !(await slow.log()).includes("waiting for the database"), `${Date.now() - began} ms`)
  const said = await owner.act("me", {}).then(() => "answered", (e) => e.refusal.sentence)
  is("one that the older cannot work beside makes it step aside", said === "A newer Scope is taking over. Try again in a moment.", said)
  await sql`INSERT INTO call (id, steps, due) VALUES (${id()}, '[{"do":"calls.tidy"}]', now())`
  is("and the newer does the jobs", await until(async () => Number((await sql`SELECT count(*) AS n FROM call WHERE timer IS NULL AND steps->0->>'do' = 'calls.tidy'`)[0].n) === 0))
  const late = await serve(db, scope, false)
  await wait(2_500)
  is("an older one that is started now stops by itself and says why", late.child.exitCode === 1 && (await late.log()).includes("taken over by a newer Scope"))
})

await part("the release before this one", 6, async () => {
  const before = `${dir}/before`
  if (!(await Bun.file(before).exists())) return is("a published release can be fetched", !process.env.CI, "it could not, so this is left out")
  const db = await fresh(), old = await serve(db, before), token = (await $`${before} key owner owner`.env(env(db)).quiet().text()).trim(), task = { kind: "task", make: true, set: { title: "x" } }
  const asked = async (base: string) => Promise.all([
    { do: "find", with: { kind: "person" } }, { do: "find", with: { kind: "company" } }, { do: "kinds" }, { do: "inbox" }, { do: "change", with: { changes: [{ ...task, id: id() }] } },
  ].map(async (step) => ({ step: step.do, ...await call(base, token, [step]) })))
  // It either knows nothing that it cannot read or says that its time is over. A fault would be everybody's.
  const well = (all: Awaited<ReturnType<typeof asked>>) => all.every((one) => one.status === 200) || all.every((one) => one.status === 503 && one.text.includes("A newer Scope is taking over"))
  is("it works", (await asked(old.base)).every((one) => one.status === 200), await Bun.file(before).text().then((text) => text.match(/scope:(\w+)/)?.[1]))
  const now = await serve(db), beside = await asked(old.base)
  is("beside this one it goes on or steps aside", well(beside), beside.map((one) => `${one.step} ${one.status}${one.status === 500 ? one.text : ""}`).join(", "))
  is("and this one works on what it made", (await asked(now.base)).every((one) => one.status === 200))
  await old.end(); await now.end()
  const again = await serve(db, before, false)
  await until(async () => again.child.exitCode !== null || await again.ready())
  is("started again it goes on or says why not", again.child.exitCode === null ? well(await asked(again.base)) : (await again.log()).includes("taken over by a newer Scope"), (await again.log()).split("\n").at(-2))
})

await part("a backup", 2, async () => {
  const { db, owner, sql } = await company()
  await owner.change(Array.from({ length: 50 }, (_, i) => ({ kind: "person", id: id(), make: true, set: { given: "Person", family: `${i}`, email: `p${i}@example.test` } })))
  const copy = await fresh()
  const done = await $`docker exec ${container} sh -c ${`pg_dump -U postgres ${db} | psql -U postgres -q -v ON_ERROR_STOP=1 ${copy}`}`.quiet().nothrow()
  const other = await serve(copy), restored = connect(other.base, await key(copy))
  const count = async (s: typeof owner) => ((await s.act("total", { kind: "person" })).answer.groups as any[])[0].count
  is("a plain dump into an empty database is a whole Scope, beside the first", done.exitCode === 0 && await count(restored) === 50 && await count(owner) === 50, done.stderr.toString().slice(0, 200))
  await restored.make("person", { given: "After the restore" })
  is("and goes on from there", await count(restored) === 51 && Number((await sql`SELECT count(*) AS n FROM person`)[0].n) === 50)
  await other.end()
  // Since the backup somebody has asked to be forgotten. Its list of ids lies beside the backups, and is applied before anybody comes in.
  const [gone] = await sql`SELECT id FROM person WHERE email = 'p7@example.test'`
  await owner.act("erase", { id: gone.id })
  const list = await $`${scope} erased`.env(env(db)).quiet().text(), said = await $`${scope} restored < ${new Response(list)}`.env(env(copy)).quiet().nothrow()
  const there = new SQL(url(copy)), left = await there`SELECT (SELECT count(*) FROM person) AS people, (SELECT count(*) FROM change c WHERE c::text LIKE '%p7@example.test%') AS lines`
  is("whoever was erased since is erased there too", list.trim() === gone.id && said.stdout.toString().startsWith("1 were erased again") && Number(left[0].people) === 50 && Number(left[0].lines) === 0, said.stderr.toString().slice(-200))
  await there.end()
})

if (alone !== undefined) process.exit(failed || !passed ? 1 : 0)
parts.sort((a, b) => b.seconds - a.seconds)
const lost = parts.length ? [] : ["there is no such part"], lane = async (ports: number) => {
  for (let one = parts.shift(); one; one = parts.shift()) {
    const child = Bun.spawn(["bun", import.meta.path], { env: { ...process.env, PART: one.name, PORTS: `${ports}` }, stdout: "pipe", stderr: "inherit" })
    console.log((await new Response(child.stdout).text()).trimEnd())
    if (await child.exited) lost.push(one.name)
  }
}
await Promise.all([10_000, 15_000, 20_000, 25_000].map(lane))
console.log(lost.length ? `failed: ${lost.join(", ")}` : "ok: the whole program holds")
process.exit(lost.length ? 1 : 0)
