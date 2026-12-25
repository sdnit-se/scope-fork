// The whole program, tried from outside: how soon what is written in the old program is here, killed at any moment, and handed over and back
// while people go on working on both sides. `check.sh` starts it with a build of `move` and one of the server, and `try` with the databases that
// each part copies, where the old program's PostgreSQL and the new one's are.
import { $, SQL } from "bun"
import { free } from "../../server/prove/free.ts"

const dir = process.env.WORK!, only = process.argv[2]
const side = (address: string) => {
  const base = new URL(address).pathname.slice(1), url = (db: string) => address.replace(`/${base}?`, `/${db}?`)
  return { base, url, root: new SQL(url("postgres"), { max: 2 }) }
}
const there = side(process.env.MOVE_TRIAL_OLD!), here = side(process.env.MOVE_TRIAL_NEW!)
const made: [ReturnType<typeof side>, string][] = []
const wait = (ms: number) => new Promise((go) => setTimeout(go, ms))
const until = async (holds: () => Promise<boolean>, ms = 15_000) => {
  for (const start = performance.now(); performance.now() - start < ms; await wait(10)) if (await holds()) return performance.now() - start
  return Infinity
}
const id = () => crypto.randomUUID()
const n = (nr: number) => `00000000-0000-4000-8000-${String(nr).padStart(12, "0")}`

let failed = 0, passed = 0
const is = (what: string, holds: boolean, more: unknown = "") => {
  holds ? passed++ : failed++
  console.log(holds ? "ok  " : "FAIL", what, typeof more === "string" ? more : JSON.stringify(more))
}
const children = new Set<ReturnType<typeof Bun.spawn>>()
const part = async (name: string, work: () => Promise<void>) => {
  if (only && !new RegExp(only).test(name)) return
  console.log(`— ${name}`)
  await work().catch((e) => is(name, false, String(e?.stack ?? e)))
  for (const child of children) { child.kill("SIGKILL"); await child.exited }
  children.clear()
}

/** Enough of everything that a pass takes long enough to be cut off in the middle, with the figures that the old program works out. */
const MANY = `
  INSERT INTO company (id, name, "accountOwnerId", "accountDealCount", "lastActivityAt") SELECT n(10000 + x), 'Company ' || x, n(32), 0, now() FROM generate_series(1, 400) x;
  INSERT INTO person (id, "nameLastName", "emailsPrimaryEmail", "companyId", "accountId", "responsibleId", "responsibleFromAccountId", "lastActivityAt") SELECT n(20000 + x), 'Person ' || x, x || '@x.example', n(10000 + x % 400 + 1), n(10000 + x % 400 + 1), n(32), n(32), now() FROM generate_series(1, 3000) x;
  INSERT INTO note (id, title, "bodyV2Markdown") SELECT n(30000 + x), 'Note ' || x, repeat(md5(x::text) || ' ', 40) FROM generate_series(1, 3000) x;
  INSERT INTO "noteTarget" (id, "noteId", "targetPersonId") SELECT n(40000 + x), n(30000 + x), n(20000 + x) FROM generate_series(1, 3000) x;
  INSERT INTO "messageList" (id, name) SELECT n(50000 + x), 'List ' || x FROM generate_series(1, 5) x;
  INSERT INTO "messageListMember" (id, "listId", "personId") SELECT n(60000 + x), n(50000 + x % 5 + 1), n(20000 + x) FROM generate_series(1, 3000) x;
  INSERT INTO "timelineActivity" (id, "targetNoteId", "workspaceMemberId", "happensAt", "timelineActivityTypeSnapshot", properties) SELECT n(70000 + x), n(30000 + x), n(32), now() - x * interval '1 minute', '{"action":"created"}', '{}' FROM generate_series(1, 3000) x`

/** An old database and a new one, and `move` between them. */
async function pair(many = false, from = there.base) {
  const name = `prove_${Math.floor(Date.now() / 1000) + 1200}_${id().replaceAll("-", "")}`
  for (const [at, base] of [[there, from], [here, here.base]] as const) {
    await at.root.unsafe(`CREATE DATABASE ${name} TEMPLATE ${base} STRATEGY file_copy`)
    made.push([at, name])
  }
  const old = new SQL(there.url(name), { max: 8 }), now = new SQL(here.url(name), { max: 4 })
  await there.root.unsafe(`ALTER DATABASE ${name} SET search_path = workspace_trial, core, public`)
  if (many) await old.unsafe(MANY)
  const env: Record<string, string | undefined> = { ...process.env, OLD_DATABASE_URL: there.url(name), OLD_MARKETING_URL: there.url(`${there.base}_silent`), OLD_PAGES_URL: there.url(`${there.base}_silent_pages`), SCOPE_DATABASE_URL: here.url(name), OLD_SECRET: "x", SCOPE_ADDRESS: "https://crm.example.test" }
  const start = (...args: string[]) => {
    const child = Bun.spawn([`${dir}/move`, ...args], { env, stdout: "pipe", stderr: "pipe" })
    children.add(child)
    return child
  }
  const run = async (...args: string[]) => {
    const child = start(...args), [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
    return { code: await child.exited, out, err }
  }
  /** Starts it and ends it after so many milliseconds, unless it was faster. */
  const cut = async (ms: number, ...args: string[]) => {
    const child = start(...args)
    await Promise.race([wait(ms), child.exited])
    child.kill("SIGKILL")
    await child.exited
    return child.signalCode === "SIGKILL"
  }
  const one = async (db: SQL, text: string) => Object.values((await db.unsafe(text))[0] ?? {})[0] as any
  return { name, old, now, env, start, run, cut, one }
}

/** The real server on a new database. Whoever is signed in to the old program comes with its cookie. */
async function served(env: Record<string, string | undefined>) {
  const port = free(), base = `http://127.0.0.1:${port}`
  children.add(Bun.spawn([`${dir}/scope`, "serve"], { env: { ...env, SCOPE_LISTEN: `127.0.0.1:${port}` }, stdout: "ignore", stderr: "ignore" }))
  await until(() => fetch(`${base}/readyz`).then((r) => r.ok, () => false))
  const as = (token: string): Record<string, string> => (token.startsWith("sess_") ? { cookie: `__Host-twenty-session=${token}`, origin: env.SCOPE_ADDRESS! } : { authorization: `Bearer ${token}` })
  /** An open page: the kinds that it is told of, and when. */
  const page = async (token: string) => {
    const told: { at: number; kinds: string[] }[] = [], live = await fetch(`${base}/live`, { headers: as(token) })
    void (async () => { for await (const part of live.body!.pipeThrough(new TextDecoderStream())) for (const line of part.split("\n")) if (line.startsWith("data: ")) told.push({ at: performance.now(), kinds: line.slice(6).split(" ") }) })().catch(() => {})
    return told
  }
  /** As the screens do: whoever is told to wait a moment asks again, twice. */
  const ask = async (token: string, name: string, input: unknown) => {
    const send = () => fetch(`${base}/do`, { method: "POST", headers: { ...as(token), "content-type": "application/json" }, body: JSON.stringify({ steps: [{ do: name, with: input }] }) }).catch(() => null)
    let got = await send()
    for (const ms of [300, 1_500]) if (got?.status === 503) { await wait(ms); got = await send() }
    return { ok: got?.ok ?? false, body: await got?.json().catch(() => null) }
  }
  return Object.assign(ask, { page })
}
const hash = (token: string) => new Bun.CryptoHasher("sha256").update(token).digest("hex")
const ALL = ["shape", "colleagues", "signin", "customers", "kleer", "recruitment", "audience", "activity", "mail"]

await part("a second", async () => {
  const p = await pair(true), ask = await served(p.env)
  const lay = p.start("lay")
  await until(async () => (await p.one(p.now, "SELECT count(*)::int FROM move.laid").catch(() => 0)) > 15_000)
  const slow: number[] = []
  // The same PostgreSQL has other databases that somebody writes in all the time.
  const noise = setInterval(() => p.now.unsafe("UPDATE resting SET copied_at = copied_at WHERE area = 'shape'").catch(() => 0), 20)
  for (let i = 0; i < 20; i++) {
    const token = `sess_${i}`
    await p.old.unsafe(`INSERT INTO core."userSession" ("tokenHash", "userId", "workspaceId", "userWorkspaceId", "authProvider", "expiresAt", "lastActiveAt") VALUES ('${hash(token)}', n(12), n(1), n(22), 'google', now() + interval '90 days', now())`)
    slow.push(await until(async () => (await p.one(p.now, `SELECT count(*)::int FROM pass WHERE hash = '${hash(token)}'`)) === 1))
    await wait(Math.random() * 300)
  }
  slow.sort((a, b) => a - b)
  is("somebody who signs in there is let in here within a second, or a little later when the machine is busy", slow[10] < 1_000 && slow[19] < 10_000, { middle: Math.round(slow[10]), slowest: Math.round(slow[19]) })
  // Somebody opens a page in the very moment that they have signed in, and nothing that is laid leaves a line in the history.
  await p.old.unsafe(`INSERT INTO core."userSession" ("tokenHash", "userId", "workspaceId", "userWorkspaceId", "authProvider", "expiresAt", "lastActiveAt") VALUES ('${hash("sess_now")}', n(12), n(1), n(22), 'google', now() + interval '90 days', now())`)
  is("nobody is sent to sign in again who has just done so there", (await ask("sess_now", "me", {})).body?.answers?.[0]?.member === n(32))
  const told = await ask.page("sess_now"), wrote = performance.now()
  await p.old.unsafe(`UPDATE person SET "automatedEmailBlock" = 'BLOCKED' WHERE id = n(20001); DELETE FROM person WHERE id = n(20002)`)
  const then = await until(async () => (await p.one(p.now, `SELECT (SELECT blocked_at IS NOT NULL FROM person WHERE id = '${n(20001)}') AND NOT EXISTS (SELECT FROM person WHERE id = '${n(20002)}')`)) === true)
  is("so is whoever is blocked or erased", then < 10_000, { ms: Math.round(then) })
  const heard = await until(async () => told.some((one) => one.at > wrote && one.kinds.includes("person")))
  is("and the page that is open there is told of it", heard < 10_000, { ms: Math.round(told.find((one) => one.at > wrote && one.kinds.includes("person"))!.at - wrote) })
  await p.old.unsafe(`UPDATE core."user" SET disabled = true WHERE id = n(13)`)
  const out = await until(async () => (await p.one(p.now, `SELECT left_at IS NOT NULL FROM member WHERE id = '${n(33)}'`)) === true)
  is("and whoever is shut out", out < 10_000, { ms: Math.round(out) })
  clearInterval(noise)
  lay.kill()
  is("their session lets them in at the real server", (await ask("sess_3", "me", {})).body?.answers?.[0]?.member === n(32))
  const no = await ask("sess_3", "change", { changes: [{ kind: "company", id: n(10001), set: { city: "Lund" } }] })
  is("who is told there that this is still a copy", !no.ok && String(no.body?.sentence).startsWith("This is still kept in the old Scope."), no.body?.sentence)
})

await part("kill it while it lays", async () => {
  const p = await pair(true)
  const other = await pair(true), start = performance.now()
  await other.run("lay", "once")
  let takes = performance.now() - start
  // Three to five of them on GitHub's machines. What makes PostgreSQL work at every row shows here first.
  is("a first pass over 3,000 people and what hangs on them takes seconds", takes < (process.env.CI ? 15_000 : 60_000), { ms: Math.round(takes) })
  let cuts = 0, half = 0
  for (let i = 0; cuts < 10 && i < 100; i++) {
    // Once a pass has come to its end the next ones have less to do, and end sooner.
    const began = performance.now()
    if (await p.cut(Math.random() * takes, "lay", "once")) cuts++
    else takes = performance.now() - began
    const [records, laid, off] = [await p.one(p.now, "SELECT count(*)::int FROM record r JOIN kind k ON k.name = r.kind WHERE k.name = 'person'"), await p.one(p.now, "SELECT count(*)::int FROM move.laid WHERE source = 'person'").catch(() => 0), await p.one(p.now, "SELECT count(*)::int FROM pg_trigger WHERE tgname IN ('keep', 'copied') AND tgenabled <> 'O'")]
    if (records !== laid || (records !== 0 && records !== 3_000) || off !== 0) half++
    if (records) await p.old.unsafe(`UPDATE person SET "jobTitle" = '${i}'`)
  }
  is("cut off at ten moments, nothing is half done", half === 0 && cuts === 10, { cuts, half })
  const [last, again, same] = [await p.run("lay", "once"), await p.run("lay", "once"), await p.run("compare")]
  is("the next pass brings all of it, the one after writes nothing, and both hold the same", last.code === 0 && again.err.includes('"laid":0,"erased":0,"lines":0,"bettered":0') && same.out.includes("Both hold the same."), same.out.split("\n").slice(-2)[0])
})

await part("a backup", async () => {
  const p = await pair(), backup = await pair()
  for (const one of [p.old, backup.old]) await one.unsafe(`SET trial.by = 'System'; INSERT INTO company (id, name) VALUES (n(101), 'A'); INSERT INTO person (id, "nameLastName", "companyId", "deletedAt") VALUES (n(111), 'emptied', n(101), '2026-12-10 16:00+00'), (n(112), 'erased by hand', NULL, '2026-12-11+00'), (n(113), 'still there', NULL, '2026-12-12+00'); INSERT INTO "_jobApplication" (id, name, "personId") VALUES (n(131), 'erased by hand, sailor', n(112))`)
  // Its newest row says when it was made.
  for (const { t } of await backup.old.unsafe(`SELECT attrelid::regclass::text AS t FROM pg_attribute JOIN pg_class c ON c.oid = attrelid WHERE attname = 'updatedAt' AND relkind = 'r'`)) await backup.old.unsafe(`UPDATE ${t} SET "updatedAt" = '2026-12-23 23:17+00'`)
  // The night takes one person and writes that down. Nothing says who took the application that hung on another.
  await p.old.unsafe(`DELETE FROM person WHERE id = n(111); INSERT INTO scope.history (at, object, record_id, action, via) VALUES ('2026-12-24 00:10:02+00', 'person', n(111), 'destroyed', 'database'); DELETE FROM "_jobApplication"; UPDATE core.workspace SET "trashRetentionDays" = 365`)
  p.env.OLD_TRASH_URL = there.url(backup.name)
  const lay = await p.run("lay", "once")
  is("the very first pass brings what the old program has emptied from its trash, with what it belonged to", (await p.one(p.now, `SELECT company::text FROM person WHERE id = '${n(111)}'`)) === n(101), lay.err.trim())
  await p.old.unsafe(`DELETE FROM person WHERE id = n(112)`)
  for (let i = 0; i < 2; i++) await p.run("lay", "once")
  is("and nobody whom somebody has erased comes back with it, however often it is read", (await p.one(p.now, "SELECT string_agg(family, ', ' ORDER BY id) FROM person")) === "emptied, still there" && (await p.one(p.now, "SELECT count(*)::int FROM application")) === 0)
})

await part("a night with Kleer, kept and played again", async () => {
  const [before, after] = [await pair(), await pair()], today = new Date().toLocaleDateString("sv", { timeZone: "Europe/Stockholm" }), month = `${today.slice(0, 7)}-01`
  const bill = (client: number, certified = true) => ({ "invoice-date": today, "due-date": "2099-12-31", amount: 100000, remaining: 125000, status: "UNPAID", certified, "client-ref": { id: client }, "your-reference": "Åsa Öberg",
    rows: { rows: [{ quantity: 10, price: 10000, product: { id: client }, description: "Hours - Ada Lind", period: { "end-date": today }, dimensions: { "dimension-entries": [{ id: 31 }] } }] } })
  const lists: Record<string, [string, any[]]> = { client: ["clients", [{ id: 7, name: "Kvast AB" }, { id: 8, name: "Nytt Skepp" }]], product: ["products", [{ id: 7, name: "Hours" }, { id: 8, name: "Gifts" }]], user: ["users", [{ id: 1, name: "Ada Lind" }]], dimension: ["dimensions", [{ id: 3, name: "Trade" }]], "dimension/3/entry": ["dimension-entries", [{ id: 31, name: "Boats" }]] }
  let short = 0
  const kleer = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: (req) => {
    const url = new URL(req.url), bills = url.searchParams.get("filter") === "certified" ? [bill(7), bill(8)] : [bill(7), bill(8), bill(7, false)]
    const [list, items] = lists[url.pathname.replace("/v1/company/4711/", "")] ?? ["client-invoices", bills]
    return req.headers.get("x-token") === "kleer-key" ? Response.json({ [list]: items, size: items.length + short }) : new Response("{}", { status: 401 })
  } })
  await Bun.write(`${dir}/kleer.key`, "kleer-key\n")
  await Bun.write(`${dir}/settings.json`, JSON.stringify({ "kleer.names": { products: { Hours: "consulting" }, areas: { Boats: "boats" }, dimensions: ["Trade"], endings: ["ab"] }, "kleer.sets_customer": true, "kleer.makes_tasks": true }))
  const night = async (more: Record<string, string>, ...args: string[]) => {
    const child = Bun.spawn(["bun", new URL("../kleer/nights.ts", import.meta.url).pathname, ...args], { env: { ...process.env, KLEER: `http://127.0.0.1:${kleer.port}/v1/company/4711`, KLEER_KEY_FILE: `${dir}/kleer.key`, OLD_AFTER_URL: there.url(after.name), OLD_SECRET: "x", SETTINGS: `${dir}/settings.json`, SCOPE_TRIAL_URL: here.url("postgres"), WORK: dir, ...more }, stdout: "pipe", stderr: "pipe" })
    const [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
    return { code: await child.exited, out, err }
  }
  // What was there, and what the old job made of it.
  for (const one of [before.old, after.old]) await one.unsafe(`INSERT INTO company (id, name) VALUES (n(101), 'KVAST'); INSERT INTO person (id, "nameFirstName", "nameLastName", "companyId") VALUES (n(111), 'Åsa', 'Öberg', n(101)); INSERT INTO opportunity (id, name, "companyId", "salesStage", "closeDate") VALUES (n(121), 'Boats', n(101), 'CLOSED_WON', '${today} 12:00+00')`)
  await after.old.unsafe(`UPDATE company SET "kleerClientIds" = '7', "kleerCustomerState" = 'CURRENT ${today}', "customerRelationship" = 'CURRENT', "lastInvoiceAt" = '${today}', buys = '{BOATS}', unpaid = '1 250 kr · 1 faktura', "invoicedThisYearAmountMicros" = 1000000000, "invoicedThisYearCurrencyCode" = 'SEK', "invoicedLastYearAmountMicros" = 0, "invoicedLastYearCurrencyCode" = 'SEK', "invoicedLastThreeMonthsAmountMicros" = 0, "invoicedLastThreeMonthsCurrencyCode" = 'SEK';
    UPDATE person SET "lastOrderedAt" = '${today}'; UPDATE opportunity SET "monthsSinceWon" = 0, "invoicedSinceWonAmountMicros" = 1000000000, "invoicedSinceWonCurrencyCode" = 'SEK';
    INSERT INTO "_kleerMonth" (id, name, month, area, "amountAmountMicros", "amountCurrencyCode", recent, "companyId", "createdBySource", "createdByName", "updatedByName") VALUES (n(401), '${month.slice(0, 7)}', '${month}', 'BOATS', 1000000000, 'SEK', true, n(101), 'API', 'Night', 'Night');
    INSERT INTO "_kleerAssignment" (id, name, area, since, "lastInvoicedMonth", state, "kleerKey", "companyId", "createdBySource", "createdByName", "updatedByName") VALUES (n(411), 'Ada Lind', 'BOATS', '${month}', '${month}', 'ONGOING', '7:0:ada lind', n(101), 'API', 'Night', 'Night');
    INSERT INTO task (id, title, "bodyV2Markdown", "createdBySource", "createdByName") VALUES (public.uuid_generate_v5('79d2c710-4ca1-4941-b39c-2274c3874834', 'new-customer 8'), 'New customer in Kleer: Nytt Skepp', 'Write 8 there', 'API', 'Night')`)
  const kept = await night({}, "keep", `${dir}/night.json`), same = await night({ OLD_BEFORE_URL: there.url(before.name) }, "play", `${dir}/night.json`)
  is("the new Scope makes the same of it as the old job, and asks Kleer the very same questions", kept.code === 0 && same.code === 0 && same.out.endsWith("Both made the same of it.\n"), kept.err + same.out + same.err)
  await after.old.unsafe(`UPDATE company SET "invoicedThisYearAmountMicros" = 999000000`)
  const other = await night({}, "play", `${dir}/night.json`, "--show")
  is("and one amount that is another is found, and nothing else", other.code === 1 && other.out.includes(`company ${n(101)} invoiced_this_year: {"amount":999,"currency":"SEK"} became {"amount":1000,"currency":"SEK"}`) && other.out.endsWith("\n1 differences.\n"), other.out + other.err)
  short = 1
  const cut = await night({}, "keep", `${dir}/cut.json`)
  is("what Kleer cuts short is kept, and said", cut.code === 1 && cut.out.includes("client/invoice: 2 of 3") && await Bun.file(`${dir}/cut.json`).exists(), cut.out + cut.err)
  kleer.stop(true)
})

/** Whether anybody can write a list on either side. */
const writers = async (p: Awaited<ReturnType<typeof pair>>) => {
  const there = await p.old.unsafe(`UPDATE "messageList" SET position = position + 1 WHERE id = n(50001)`).then(() => true, () => false)
  const here = await p.now.unsafe(`DO $$ BEGIN PERFORM set_config('scope.who', '{"via":"trial"}', true); UPDATE list SET description = clock_timestamp()::text WHERE id = '${n(50001)}'; END $$`).then(() => true, () => false)
  return { there, here }
}

await part("kill it while lists change hands and go back", async () => {
  const p = await pair(true)
  await p.run("lay", "once")
  let both = 0, stuck = 0, cuts = 0
  for (let i = 0; i < 20; i++) for (const verb of ["hand", "back"]) {
    if (await p.cut(Math.random() * (verb === "hand" ? 500 : 60), verb, "audience")) cuts++
    const cut = await writers(p)
    if (cut.there && cut.here) both++
    const again = await p.run(verb, "audience"), now = await writers(p)
    const done = again.code === 0 || again.err.includes("already") || again.err.includes("has not been handed over")
    if (!done || now.there !== (verb === "back") || now.here !== (verb === "hand")) { stuck++; console.log(verb, again, now) }
  }
  is("cut off at 40 moments, never can both sides write, and doing it again ends well", both === 0 && stuck === 0 && cuts > 10, { cuts, both, stuck })
  await p.run("lay", "once")
  const same = await p.run("compare")
  is("afterwards both hold the same", same.out.includes("Both hold the same."), same.out.split("\n").slice(-3).join(" "))
})

await part("people work while it changes hands", async () => {
  const p = await pair(true)
  await p.run("lay", "once")
  const lay = p.start("lay")
  const kept = { there: new Set<string>(), here: new Set<string>() }
  let going = true
  await p.old.unsafe(`INSERT INTO core."userSession" ("tokenHash", "userId", "workspaceId", "userWorkspaceId", "authProvider", "expiresAt", "lastActiveAt") VALUES ('${hash("sess_x")}', n(12), n(1), n(22), 'google', now() + interval '90 days', now())`)
  await wait(1_500)
  const ask = await served(p.env)
  const there = Array.from({ length: 4 }, async () => {
    while (going) { const one = id(); await p.old.unsafe(`INSERT INTO "messageList" (id, name) VALUES ('${one}', 'x')`).then(() => kept.there.add(one), () => 0); await wait(5) }
  })
  const here = Array.from({ length: 4 }, async () => {
    while (going) { const one = id(); (await ask("sess_x", "change", { changes: [{ kind: "list", id: one, make: true, set: { name: "y" } }] })).ok && kept.here.add(one); await wait(5) }
  })
  // As many as say something, which takes a slow machine longer.
  await until(async () => kept.there.size > 40)
  const start = performance.now(), hand = await p.run("hand", "audience"), took = performance.now() - start
  await until(async () => kept.here.size > 40)
  const [first, second] = [kept.there.size, kept.here.size]
  const missing = async (db: SQL, table: string, all: Set<string>) => {
    const ids = [...all], got = new Set((await db.unsafe(`SELECT id::text FROM ${table}`)).map((r: any) => r.id))
    return ids.filter((one) => !got.has(one)).length
  }
  is("lists change hands while four people make lists on each side", hand.code === 0 && first > 20 && second > 20, { ms: Math.round(took), first, second, said: hand.err })
  is("every list that somebody was told is saved is here", (await missing(p.now, "list", kept.there)) + (await missing(p.now, "list", kept.here)) === 0)
  const back = await p.run("back", "audience")
  await wait(700)
  going = false
  await Promise.all([...there, ...here])
  is("and after they went back every one of them is there", back.code === 0 && (await missing(p.old, `"messageList"`, kept.there)) + (await missing(p.old, `"messageList"`, kept.here)) === 0, { there: kept.there.size, here: kept.here.size, said: back.err })
  lay.kill()
  await lay.exited
  await p.run("lay", "once")
  const same = await p.run("compare")
  is("and both hold the same", same.out.includes("Both hold the same."), same.out.split("\n").slice(-3).join(" "))
})

await part("anybody writes anything while all of it changes hands", async () => {
  let slipped = 0, lost = 0, written = 0, late = 0
  const rounds = 3, shut: number[] = []
  for (let round = 0; round < rounds; round++) {
    const p = await pair(true), last = new Map<string, string | null>(), any = (from: number, many: number) => n(from + 1 + Math.floor(Math.random() * many))
    // This colleague's address stands on their account alone.
    await p.old.unsafe(`UPDATE "workspaceMember" SET "userEmail" = '' WHERE id = n(32)`)
    await p.run("lay", "once")
    const areas = (await p.run("hand")).err.match(/There are: ([^.]*)\./)![1].split(", ")
    const uploads = `${process.env.OLD_FILES}/${await p.one(p.old, `SELECT n(1) || '/' || "universalIdentifier" FROM core.application ORDER BY "createdAt", id LIMIT 1`)}/files-field`
    let going = true, turn = 0
    // Each is one write as the old program does it, and what has to stand here afterwards when it was told that it is saved. The last three show
    // here only through another table than the one that they are written in.
    const writes: [string, (id: string, word: string) => [string, string | null], () => string][] = [
      ["company", (id, word) => [`UPDATE company SET name = '${word}' WHERE id = '${id}'`, word], () => any(10_000, 400)],
      ["person", (id, word) => [`UPDATE person SET "jobTitle" = '${word}' WHERE id = '${id}'`, word], () => any(20_000, 1_500)],
      ["person", (id) => [`DELETE FROM person WHERE id = '${id}'`, null], () => any(21_500, 1_500)],
      ["note", (id, word) => [`UPDATE note SET "bodyV2Markdown" = '${word}' WHERE id = '${id}'`, word], () => any(30_000, 3_000)],
      ["list", (id, word) => [`INSERT INTO "messageList" (id, name) VALUES ('${id}', '${word}') ON CONFLICT (id) DO UPDATE SET name = excluded.name`, word], () => any(50_000, 60)],
      ["task", (id, word) => [`INSERT INTO task (id, title) VALUES ('${id}', '${word}') ON CONFLICT (id) DO UPDATE SET title = excluded.title`, word], () => any(80_000, 60)],
      ["member", (id, word) => [`UPDATE core."user" SET email = '${word}@x.example' WHERE id = (SELECT "userId" FROM "workspaceMember" WHERE id = '${id}')`, `${word}@x.example`], () => n(32)],
      ["file", (id, word) => [`WITH f AS (INSERT INTO core.file (id, path, size, "mimeType", "workspaceId", "applicationId") SELECT gen_random_uuid(), 'files-field/${word}', 1, '${word}', n(1), a.id FROM core.application a ORDER BY a."createdAt", a.id LIMIT 1 RETURNING id) INSERT INTO attachment (id, name, file, "targetCompanyId") SELECT '${id}', 'x', jsonb_build_array(jsonb_build_object('fileId', f.id)), n(10001) FROM f`, word], () => id()],
      ["view", (id, word) => [`INSERT INTO core.view (id, name, "objectMetadataId") VALUES ('${id}', '${word}', n(61)) ON CONFLICT (id) DO UPDATE SET name = excluded.name`, word], () => any(95_000, 40)],
    ]
    const shows: Record<string, string> = { company: "name", person: "title", note: "body", list: "name", task: "title", member: "email", file: "type", view: "name" }
    const busy = new Set<string>()
    const people = Array.from({ length: 6 }, async () => {
      while (going) {
        const [kind, says, picks] = writes[Math.floor(Math.random() * writes.length)], one = picks(), key = `${kind} ${one}`
        if (busy.has(key) || last.get(key) === null) continue
        busy.add(key)
        const word = `r${round}w${turn++}`, [text, stands] = says(one, word)
        if (kind === "file") await Bun.write(`${uploads}/${word}`, "x")
        await p.old.unsafe(text).then(() => { last.set(key, stands); written++ }, (e) => { if (!String(e?.message).startsWith("This has moved")) { late++; console.log(String(e?.message), text) } })
        busy.delete(key)
        await wait(Math.random() * 60)
      }
    })
    await wait(300 + Math.random() * 500)
    const hand = await p.run("hand", ...areas), known = hand.out.match(/--aside=(\d+) --waits=(\d+)/)
    const done = hand.code === 0 ? hand : await p.run("hand", ...areas, `--aside=${known?.[1]}`, `--waits=${known?.[2]}`)
    const from = done.err.match(/"ts":"([^"]*)"[^\n]*"shut"/)?.[1]
    if (from) shut.push(Date.now() - Date.parse(from))
    going = false
    await Promise.all(people)
    if (done.code !== 0) { slipped++; console.log(hand.out.split("\n").filter((l) => !l.includes(" 0 differ")).slice(-30).join("\n"), hand.err); continue }
    for (const kind of Object.keys(shows)) {
      const got = new Map((await p.now.unsafe(`SELECT id::text AS id, "${shows[kind]}"::text AS says FROM "${kind}"`)).map((r: any) => [r.id, r.says]))
      for (const [key, stands] of last) if (key.startsWith(`${kind} `) && (got.get(key.slice(kind.length + 1)) ?? null) !== stands) { lost++; if (lost < 5) console.log("lost", key, stands, got.get(key.slice(kind.length + 1))) }
    }
    const after = await p.run("compare", "--after")
    // As if it had never changed hands: then the whole comparison finds nothing that was not here yet.
    await p.now.unsafe("DELETE FROM move.handed")
    const whole = await p.run("compare")
    if (after.code !== 0 || whole.out.includes("were not here yet") || / [1-9]\d* differ|^[1-9]\d* differences/m.test(whole.out)) { slipped++; console.log(after.out, whole.out.split("\n").filter((l) => !l.includes(" 0 differ")).slice(0, 20).join("\n")) }
  }
  is(`${rounds} times all of it changes hands while six people write whatever there is, and nothing slips through`, slipped === 0 && lost === 0 && late === 0 && written > 200, { written, lost, slipped, late, shut })
})

const folder = process.env.COMPANY
if (folder) await part("a whole company", async () => {
  const p = await pair(false, "template1")
  await there.root.unsafe(`ALTER DATABASE ${p.name} RESET search_path`)
  for (const [file, address] of [["default", "OLD_DATABASE_URL"], ["marketing_authoring", "OLD_MARKETING_URL"], ["platform", "OLD_PAGES_URL"]]) {
    const db = file === "default" ? p.name : (await pair(false, "template1")).name
    await $`zstd --decompress --stdout ${folder}/${file}.sql.zst | docker exec --interactive scope-trials-16 psql --quiet --no-psqlrc --username postgres --set ON_ERROR_STOP=1 --dbname ${db}`.quiet()
    p.env[address] = there.url(db)
  }
  p.env.OLD_SECRET = (await Bun.file(`${folder}/word`).text()).trim()
  const [first, second] = [await p.run("lay", "once"), await p.run("lay", "once")]
  is("all of it is laid, and the second pass writes nothing", first.code === 0 && second.err.includes('"laid":0,"erased":0,"lines":0,"bettered":0'), first.err.trim())
  const same = await p.run("compare"), waits = same.out.match(/(\d+) differences, (\d+) other figures, (\d+) that wait for a piece, (\d+) set aside/)
  is("nothing differs", waits?.[1] === "0" && waits[4] === "0" || same.out.includes("Both hold the same."), same.out.split("\n").filter((l) => !l.includes(" 0 differ")).join("\n"))
  const refused = await p.run("hand", ...ALL), known = refused.out.match(/--aside=(\d+) --waits=(\d+)/)
  const hand = refused.code === 0 ? refused : await p.run("hand", ...ALL, `--aside=${known?.[1]}`, `--waits=${known?.[2]}`)
  is("all of it changes hands", hand.code === 0, hand.err)
  const key = (await $`${dir}/scope key trial owner`.env(p.env).quiet().text()).trim(), ask = await served(p.env)
  const kinds = [...new Set((await ask(key, "kinds", {})).body.answers[0].kinds.map((k: any) => k.name))] as string[]
  let unread = 0
  for (const kind of kinds) if (!(await ask(key, "find", { kind, limit: 100 })).ok) unread++
  is("the real server reads every kind of it", unread === 0 && kinds.length > 15, { kinds: kinds.length, unread })
  const made = id(), about = id(), company = await p.one(p.now, "SELECT id::text FROM company WHERE trashed_at IS NULL LIMIT 1"), deal = await p.one(p.now, "SELECT id::text FROM deal WHERE trashed_at IS NULL AND company IS NOT NULL LIMIT 1")
  const work = await ask(key, "change", { changes: [{ kind: "note", id: made, make: true, set: { body: "Called" } }, { kind: "about", id: about, make: true, set: { item: made, target: company } }, { kind: "deal", id: deal, set: { stage: "won" } }] })
  const back = await p.run("back", ...ALL)
  is("a day's work goes back", work.ok && back.code === 0 && !back.out.includes("did not go back"), back.out + back.err)
  const schema = await p.one(p.old, `SELECT "databaseSchema" FROM core.workspace WHERE "deletedAt" IS NULL`)
  is("and stands there", (await p.one(p.old, `SELECT title FROM "${schema}".note WHERE id = '${made}'`)) === "Called" && (await p.one(p.old, `SELECT "salesStage"::text FROM "${schema}".opportunity WHERE id = '${deal}'`)) === "CLOSED_WON")
  await p.run("lay", "once")
  const end = await p.run("compare")
  is("and nothing differs once more", !/[1-9]\d* differences/.test(end.out), end.out.split("\n").slice(-2)[0])
})

for (const [at, name] of made) await at.root.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`)
console.log(`${passed} held, ${failed} did not`)
process.exit(failed ? 1 : 0)
