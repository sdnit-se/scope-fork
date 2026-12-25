// Days of real use of the new Scope, for trying the way back: every sort of thing that people do there, over as many days as there are, with a clock
// that somebody moves. It asks the server like a screen or an agent does, and it is not told how `move` works.
//
//     days.ts work DAYS       does the work, a day at a time
//     days.ts keep FILE       writes down all that stands in the new Scope
//     days.ts lost A B SAID   what stood in the one and not in the other, by kind and field. It ends with 1 when some of it is not in what `move` said
//     days.ts shown FILE      what the old program shows of all that, asked at its own server, and what it shows otherwise
//     days.ts there           some days of work in the old program, at its own server
//     days.ts after           what has to be true when everything has gone over once more
//
// SCOPE is the address of the new one and OLD_API that of the old one, NEW_SQL and OLD_SQL are commands that take SQL for each side, CLOCK is one that
// is given how many days have gone, and CONTROL is the door of the pretended world, for mail and everything else that comes from outside. Without
// it that is left out. RELEASES are commands, one on a line, that each bring another release of the new Scope, on the fourth day, the seventh and
// so on. EXCEPT are the ids of records that somebody goes on writing in meanwhile. KEPT is a file that remembers from one of these to the next what was made.
import { createHash, createHmac, randomUUID } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"

const { SCOPE = "", OLD_API = "", KEPT = "", NEW_SQL = "", OLD_SQL = "", CLOCK = "", CONTROL = "", FORM_KEY = "website", FORM_SECRET = "start-website" } = process.env
const wait = (ms: number) => new Promise((go) => setTimeout(go, ms))
const says = (command: string, input: string) => {
  const got = spawnSync("bash", ["-c", command], { input, encoding: "utf8", maxBuffer: 1 << 30 })
  if (got.status !== 0) throw new Error(`${got.stderr}`.split("\n").slice(0, 4).join(" "))
  return got.stdout.trim()
}
const sql = (text: string) => says(NEW_SQL, text)
/** The same of a whole table, a line for each row, since one value of all of them is more than the database gives to one question. */
const lines = <T = any>(text: string): T[] => sql(`SELECT to_json(x) #>> '{}' FROM (${text}) x`).split("\n").filter(Boolean).map((one) => JSON.parse(one))
/** As the server writes, with who it was. */
const hand = (text: string) => sql(`BEGIN; SELECT set_config('scope.who', '{"via":"days","rule":"by hand","acted":true}', true) \\g /dev/null\n${text}; COMMIT`)
const rows = <T = any>(text: string): T[] => JSON.parse(sql(`SELECT coalesce(json_agg(x), '[]') FROM (${text}) x`) || "[]")

// ── Who works here ──

type Who = "seller" | "colleague" | "recruiter" | "owner" | "admin"
const people = {} as Record<Who, { member: string; pass: string }>
function signed_in() {
  const all = rows<{ id: string; roles: string[] }>(`SELECT m.id, array_agg(h.role) AS roles FROM member m JOIN holds h ON h.member = m.id AND h.trashed_at IS NULL WHERE m.left_at IS NULL AND m.trashed_at IS NULL GROUP BY m.id, m.made_at ORDER BY m.made_at, m.id`)
  const with_role = (role: string, but: string[] = []) => all.find((one) => one.roles.includes(role) && !but.includes(one.id))?.id
  const seller = with_role("seller") ?? all[0].id
  const found = { seller, colleague: with_role("seller", [seller]) ?? all.at(-1)!.id, recruiter: with_role("recruiter") ?? with_role("confidential") ?? with_role("owner")!, owner: with_role("owner") ?? with_role("admin")!, admin: with_role("admin") ?? with_role("owner")! }
  for (const [who, member] of Object.entries(found)) {
    const pass = `sess_${createHash("sha256").update(`${who} ${member} of these days`).digest("hex")}`
    people[who as Who] = { member, pass }
    hand(`INSERT INTO pass (id, hash, member, ends_at) VALUES (gen_random_uuid(), encode(sha256('${pass}'), 'hex'), '${member}', now() + interval '180 days') ON CONFLICT DO NOTHING`)
  }
}

class Refused extends Error {}
/** The last call that somebody made, for whoever takes it back. */
let last = ""
async function asks(who: Who, steps: { do: string; with?: unknown }[]) {
  last = randomUUID()
  const { pass } = people[who], body = JSON.stringify({ id: last, steps: steps.map((one) => ({ with: {}, ...one })) })
  for (let again = 0; ; again++) {
    const got = await fetch(`${SCOPE}/do`, { method: "POST", body, headers: { cookie: `twenty-session=${pass}; __Host-twenty-session=${pass}`, origin: process.env.SCOPE_ADDRESS ?? SCOPE, "content-type": "application/json" } }).catch(() => undefined)
    if (got?.ok) return (await got.json()).answers as any[]
    if (again < 6 && (!got || got.status >= 500)) { await wait(500); continue }
    throw new Refused(`${steps.map((one) => one.do).join(" ")}: ${got ? JSON.stringify(await got.json().catch(() => got.status)).slice(0, 300) : "nobody answers"}`)
  }
}
const act = async (who: Who, what: string, input: unknown = {}) => (await asks(who, [{ do: what, with: input }]))[0]
type Change = { kind: string; id: string; make?: boolean; set?: Record<string, unknown>; trash?: boolean }
const change = (who: Who, ...changes: Change[]) => act(who, "change", { changes })
const make = async (who: Who, kind: string, set: Record<string, unknown>, id: string = randomUUID()) => { await change(who, { kind, id, make: true, set }); return id }
const set = (who: Who, kind: string, id: string, values: Record<string, unknown>) => change(who, { kind, id, set: values })
const find = async (who: Who, kind: string, more: Record<string, unknown> = {}) => (await act(who, "find", { kind, limit: 50, ...more })).rows as any[]
const world = async (what: string, body?: unknown) => {
  const got = await fetch(`${CONTROL}/${what}`, body === undefined ? {} : { method: "POST", body: JSON.stringify(body) })
  if (!got.ok) throw new Error(`the world said ${got.status}: ${await got.text()}`)
  return got.json()
}
const until = async (what: string, holds: () => boolean | Promise<boolean>, ms = 180_000) => { for (const since = Date.now(); Date.now() - since < ms; await wait(500)) if (await holds()) return; throw new Error(`After ${ms / 1000} s not yet: ${what}`) }
const now = () => sql("SELECT to_json(now())").replaceAll('"', "")

/** What a visitor fills in on the website. */
async function visits(body: Record<string, unknown>) {
  const text = JSON.stringify({ submissionId: randomUUID(), occurredAt: now(), pageUrl: "https://www.example.test/kontakt", ...body }), at = Math.floor(Date.parse(now()) / 1000), mark = createHmac("sha256", FORM_SECRET).update(`${at}.${text}`).digest("hex")
  const got = await fetch(`${SCOPE}/marketing/intake/v1/submissions`, { method: "POST", body: text, headers: { "content-type": "application/json", "x-scope-key": FORM_KEY, "x-scope-signature": `t=${at},v1=${mark}` } })
  if (got.status !== 202) throw new Error(`the website got ${got.status}: ${(await got.text()).slice(0, 200)}`)
}

async function sends_file(who: Who, on: string, name: string, bytes: string) {
  const id = await make(who, "file", { name }), { pass } = people[who]
  const got = await fetch(`${SCOPE}/file/${id}/0`, { method: "POST", body: bytes, headers: { cookie: `twenty-session=${pass}; __Host-twenty-session=${pass}`, origin: process.env.SCOPE_ADDRESS ?? SCOPE } })
  if (!got.ok) throw new Error(`the file got ${got.status}: ${(await got.text()).slice(0, 200)}`)
  await act(who, "file.done", { id, on, size: Buffer.byteLength(bytes) })
  return id
}

// ── The work ──

/** Somebody who asks for it is erased, and what is about others too, or only names them, stays. */
async function forgets(who: Who, person: string) {
  const { parts } = await act(who, "person.all", { person }) as { parts: { ends: string; rows: { id: string }[] }[] }
  await act(who, "person.erase", { person, erase: [], keep: parts.filter((one) => ["shared", "named"].includes(one.ends)).flatMap((one) => one.rows.map((row) => row.id)) })
}

/** What was made on one day is worked with on the next. */
const kept: Record<string, string> = {}
type Work = [day: number, what: string, how: () => Promise<unknown>]
const some = (kind: string, more = "", nr = 0) => rows<{ id: string }>(`SELECT id FROM "${kind}" t WHERE trashed_at IS NULL ${more} ORDER BY made_at, id OFFSET ${nr} LIMIT 1`)[0]?.id
const work: Work[] = [
  [1, "a customer with two contacts, a deal, a note and a task", async () => {
    kept.company = await make("seller", "company", { name: "Dagarna AB", domain: "dagarna.example.test", city: "Umeå", street: "Storgatan 1", postcode: "903 26", country: "SE", sort: "private", revenue: { amount: 1250000.5, currency: "SEK" }, owner: people.seller.member })
    kept.rut = await make("seller", "person", { given: "Rut", family: "Dag", email: "rut@dagarna.example.test", more_emails: ["r.dag@dagarna.example.test"], phone: "+46701234567", more_phones: ["+4690123456"], title: "VD", company: kept.company, buys_as: "ceo", known_as: ["customer"] })
    kept.ove = await make("seller", "person", { given: "Ove", family: "Dag", email: "ove@dagarna.example.test", company: kept.company, picked: people.colleague.member })
    kept.deal = await make("seller", "deal", { name: "Drift i Umeå", company: kept.company, contact: kept.rut, amount: { amount: 480000, currency: "SEK" }, stage: "qualification", closes: "2027-02-15", chance: 0.4, owner: people.seller.member })
    kept.note = await make("seller", "note", { body: "Rut vill se oss i januari.\n\nHon har **två** kontor.", sort: "call", happened: now() })
    kept.task = await make("seller", "task", { title: "Ring Rut", body: "Om januari", due: "2027-01-04T08:00:00Z", owner: people.seller.member })
    for (const [item, target] of [[kept.note, kept.rut], [kept.note, kept.deal], [kept.task, kept.company]]) await make("seller", "about", { item, target })
  }],
  [1, "a contract on the customer, and a file with a strange name", async () => { kept.file = await sends_file("seller", kept.company, "Avtal å ä ö (slutligt).txt", "Ett avtal.\n"); kept.file2 = await sends_file("colleague", kept.deal, "utan-ändelse", "x".repeat(70_000)) }],
  [1, "what stood there before is changed", async () => {
    kept.old_company = some("company")!; kept.old_person = some("person", "AND email IS NOT NULL")!; kept.old_deal = some("deal", "AND stage NOT IN ('won', 'lost')")!; kept.old_note = some("note")!; kept.old_task = some("task", "AND state = 'todo'")!
    await set("seller", "company", kept.old_company, { name: "Nytt namn AB", city: "Kiruna", technologies: null, customer: "former" })
    await set("seller", "person", kept.old_person, { title: "Ny titel", phone: "+46850000000", company: kept.company })
    await set("colleague", "deal", kept.old_deal, { stage: "negotiation", amount: { amount: 99000, currency: "EUR" } })
    await set("seller", "note", kept.old_note, { body: "Skriven om.\n\n- ett\n- två" })
    await set("seller", "task", kept.old_task, { state: "done" })
  }],
  [1, "two contacts change addresses with each other", async () => {
    const [a, b] = rows<{ id: string; email: string }>("SELECT id, email FROM person WHERE email IS NOT NULL AND email NOT LIKE '%dagarna%' AND trashed_at IS NULL ORDER BY id LIMIT 2")
    await set("seller", "person", a.id, { email: null }); await set("seller", "person", b.id, { email: a.email }); await set("seller", "person", a.id, { email: b.email })
  }],
  [1, "a new form, an opening, an applicant", async () => {
    if (!rows(`SELECT 1 FROM holds WHERE member = '${people.recruiter.member}' AND role = 'confidential' AND trashed_at IS NULL`).length) await make("admin", "holds", { member: people.recruiter.member, role: "confidential" })
    kept.opening = await make("recruiter", "opening", { name: "Driftchef Umeå", state: "open", company: kept.company, owner: people.recruiter.member })
    kept.form = await make("admin", "form", { name: "Dagarnas formulär", source: "website:days", sort: "contact", state: "active", owner: people.seller.member, days: 2, makes_people: true, deal_stage: "qualification" })
    kept.form2 = await make("admin", "form", { name: "Sök jobb", source: "website:days-job", sort: "application", state: "active", owner: people.recruiter.member, days: 5, makes_people: true, stage: "application", opening: kept.opening })
    kept.applicant = await make("recruiter", "person", { given: "Siv", family: "Sökande", email: "siv@sok.example.test", candidate: "warm_up", pool_consent: "2026-12-20", pool_evidence: "Sa ja i telefon" })
    kept.application = await make("recruiter", "application", { name: "Siv, driftchef", person: kept.applicant, opening: kept.opening, stage: "application", owner: people.recruiter.member, review: "2027-01-10T08:00:00Z" })
  }],
  [2, "visitors write on the website", async () => {
    for (const [name, form] of [["Vera", "website:days"], ["Viktor", "website:days"], ["Vilma", "website:days-job"], ["Skräp", "website:days"], ["Okänd", "website:nowhere"]]) await visits({ sourceFormId: form, fields: { email: `${name.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@besok.example.test`, firstname: name, lastname: "Besök", company: "Besöket AB", message: "Ring mig" } })
    await until("they have been sorted", async () => rows(`SELECT 1 FROM submission WHERE source LIKE 'website:days%' AND state <> 'new'`).length >= 4)
    const [vera, viktor, , spam] = ["vera", "viktor", "vilma", "skrap"].map((one) => rows<{ id: string }>(`SELECT id FROM submission WHERE body::text LIKE '%${one}@besok%' ORDER BY received DESC`)[0].id)
    kept.vera = vera
    await act("seller", "form.deal", { submission: vera, name: "Vera från webben" })
    await act("seller", "form.assign", { submission: viktor, to: people.colleague.member })
    await set("seller", "submission", spam, { state: "spam" })
  }],
  [2, "the deal is won, and the applicant is called to an interview and put on hold", async () => {
    await set("seller", "deal", kept.deal, { stage: "won", closes: "2026-12-28" })
    await set("recruiter", "application", kept.application, { stage: "interview" }); await set("recruiter", "application", kept.application, { stage: "second_interview" })
    kept.hold = await make("recruiter", "hold", { held: kept.application, why: "En tvist" })
    await act("recruiter", "case.confirm", { application: kept.application })
    kept.sealed = await make("recruiter", "sealed", { about: kept.applicant, text: "Förtroligt om Siv" })
  }],
  [2, "a list, people on it, and what they have said about mail", async () => {
    kept.list = await make("owner", "list", { name: "Dagarnas lista", description: "Alla dagar" })
    await act("owner", "list.add", { list: kept.list, where: { field: "company", is: kept.company } })
    await act("owner", "consent.record", { person: kept.rut, email: "rut@dagarna.example.test", yes: true, source: "Sa ja på mässan", happened: "2026-12-20T10:00:00Z" })
    await act("owner", "consent.record", { person: kept.ove, email: "ove@dagarna.example.test", yes: true, source: "Sa ja på mässan", happened: "2026-12-20T10:00:00Z" })
    await act("owner", "consent.record", { person: kept.ove, email: "ove@dagarna.example.test", yes: false, source: "Ringde och sa nej", happened: "2026-12-21T10:00:00Z" })
    await act("owner", "consent.record", { person: kept.rut, email: "rut@dagarna.example.test", about: "measuring", yes: true, source: "Kryssade i", happened: "2026-12-21T10:00:00Z" })
    await set("seller", "person", kept.ove, { blocked_at: now(), blocked_why: "Bad om det" })
    const said_no = some("listed"); if (said_no) await change("owner", { kind: "listed", id: said_no, trash: true })
  }],
  [3, "a customer, a deal, a note and a task are thrown away, and one of each is taken back", async () => {
    for (const [kind, name] of [["company", "name"], ["person", "family"], ["deal", "name"], ["note", "body"], ["task", "title"], ["list", "name"], ["opening", "name"]] as const) {
      const a = await make("seller", kind, { [name]: "Slängd" }).catch(() => make("owner", kind, { [name]: "Slängd" })), b = await make("owner", kind, { [name]: "Slängd och hämtad" })
      await change("owner", { kind, id: a, trash: true }, { kind, id: b, trash: true }); await change("owner", { kind, id: b, trash: false })
    }
    kept.thrown = some("company", "", 3)!; await change("owner", { kind: "company", id: kept.thrown, trash: true })
    kept.thrown_person = some("person", "AND company IS NOT NULL", 9)!; await change("owner", { kind: "person", id: kept.thrown_person, trash: true })
  }],
  [3, "one of two customers, and one of two contacts, who were the same", async () => {
    const twin = await make("owner", "company", { name: "Dagarna Aktiebolag", kleer_numbers: ["9001"] }), other = await make("seller", "person", { given: "Rut", family: "Dag-Natt", email: "rut.natt@dagarna.example.test", company: twin })
    const note = await make("seller", "note", { body: "Skriven på tvillingen" }); await make("seller", "about", { item: note, target: twin }); await make("seller", "about", { item: note, target: other }); await make("seller", "deal", { name: "Tvillingens affär", company: twin, contact: other })
    await act("owner", "merge", { kind: "company", into: kept.company, from: [twin] }); await act("owner", "merge", { kind: "person", into: kept.rut, from: [other] })
    const [a, b] = rows<{ id: string }>("SELECT id FROM person WHERE trashed_at IS NULL AND merged_into IS NULL ORDER BY md5(id::text) LIMIT 2"); kept.merged = b.id
    await act("owner", "merge", { kind: "person", into: a.id, from: [b.id] })
  }],
  [3, "one merge was wrong and is undone, and so are a change and something that was thrown away", async () => {
    const a = await make("seller", "company", { name: "Inte samma A" }), b = await make("seller", "company", { name: "Inte samma B", city: "Luleå" })
    await act("owner", "merge", { kind: "company", into: a, from: [b] }); await act("owner", "undo", { call: last })
    await set("seller", "deal", kept.old_deal, { stage: "lost" }); await act("seller", "undo", { call: last })
    const old = some("company", "", 5)!; await change("owner", { kind: "company", id: old, trash: true }); await act("owner", "undo", { call: last })
  }],
  [4, "somebody asks to be forgotten, and a customer is erased", async () => {
    kept.erased = await make("seller", "person", { given: "Erik", family: "Glömd", email: "erik@glom.example.test", company: kept.company })
    const note = await make("seller", "note", { body: "Om Erik" }); await make("seller", "about", { item: note, target: kept.erased }); await sends_file("seller", kept.erased, "Eriks brev.txt", "Kära Scope")
    await forgets("owner", kept.erased)
    kept.erased_old = some("person", "AND email IS NOT NULL AND id NOT IN (SELECT person FROM application WHERE person IS NOT NULL)", 20)!; kept.erased_mail = rows<{ email: string }>(`SELECT email FROM person WHERE id = '${kept.erased_old}'`)[0].email; await forgets("owner", kept.erased_old)
    kept.erased_company = some("company", "", 7)!; await act("owner", "erase", { id: kept.erased_company })
  }],
  [4, "somebody new comes in, another goes, and one gets another role", async () => {
    kept.newcomer = randomUUID()
    hand(`INSERT INTO member (id, given, family, email) VALUES ('${kept.newcomer}', 'Nils', 'Ny', 'nils.ny@scope.example.test'); INSERT INTO holds (id, member, role) VALUES (gen_random_uuid(), '${kept.newcomer}', 'seller')`)
    kept.leaver = randomUUID()
    hand(`INSERT INTO member (id, given, family, email) VALUES ('${kept.leaver}', 'Liv', 'Lämnar', 'liv@scope.example.test'); INSERT INTO holds (id, member, role) VALUES (gen_random_uuid(), '${kept.leaver}', 'seller')`)
    kept.livs = await make("owner", "task", { title: "Livs uppgift", owner: kept.leaver }); await act("admin", "member.leave", { member: kept.leaver, to: people.seller.member })
    await set("seller", "deal", kept.old_deal, { owner: kept.newcomer })
    await act("seller", "profile.change", { title: "Säljchef", look: "dark", dates: "day_first", week: "monday", zone: "Europe/Helsinki" })
  }],
  [4, "a role of the company's own, with rights, and a colleague who holds it", async () => {
    await make("admin", "role", { name: "economy", words: "Ekonomi" })
    for (const [kind, may] of [["company", ["see", "change"]], ["deal", ["see"]]] as const) await make("admin", "rights", { role: "economy", kind, may })
    await make("admin", "holds", { member: kept.newcomer, role: "economy" })
    const seller = rows<{ id: string; may: string[] }>("SELECT id, may FROM rights WHERE role = 'seller' AND kind = 'list'")[0]; if (seller) await set("admin", "rights", seller.id, { may: ["see"] })
  }],
  [5, "fields, choices and a kind of the company's own, and what people write in them", async () => {
    await make("admin", "field", { kind: "company", name: "c_number", words: "Kundnummer", type: "text" }); await make("admin", "field", { kind: "deal", name: "c_risk", words: "Risk", type: "number" })
    await set("admin", "company", kept.company, { c_number: "K-100" }); await set("admin", "company", kept.old_company, { c_number: "K-101" }); await set("admin", "deal", kept.old_deal, { c_risk: 3 })
    const field = rows<{ id: string; choices: any[] }>("SELECT id, choices FROM field WHERE kind = 'company' AND name = 'technologies'")[0]
    await set("admin", "field", field.id, { choices: [...field.choices, { is: "quantum", words: "Kvantdatorer", color: "blue" }] }); await set("seller", "company", kept.company, { technologies: ["quantum", field.choices[0].is] })
    const words = rows<{ id: string }>("SELECT id FROM field WHERE kind = 'person' AND name = 'title'")[0]; await set("admin", "field", words.id, { words: "Roll på företaget" })
    await make("admin", "kind", { name: "c_boat", words: "Båtar", single: "Båt", label: "name" }); await make("admin", "field", { kind: "c_boat", name: "c_name", words: "Namn", type: "text" })
  }],
  [5, "views, the menu, favourites, a page and a dashboard are arranged", async () => {
    kept.view = await make("seller", "view", { name: "Mina i Umeå", looks: "table", ask: { kind: "company", where: { field: "city", is: "Umeå" }, order: ["name"] }, columns: [{ field: "name" }, { field: "city", width: 200 }], owner: people.seller.member })
    const view = some("view", "AND owner IS NULL")!; await set("admin", "view", view, { name: "Omdöpt vy" })
    await make("admin", "entry", { name: "Hjälp", icon: "IconHelp", address: "https://hjalp.example.test/", place: 99 }); await make("seller", "entry", { target: kept.company, member: people.seller.member, place: 1 })
    const page = rows<{ id: string; layout: any }>("SELECT id, layout FROM page WHERE kind = 'company' AND sort = 'record' AND trashed_at IS NULL")[0]
    if (page) { page.layout.tabs = [...page.layout.tabs, { id: randomUUID(), title: "Ny flik", blocks: [{ id: randomUUID(), type: "text", body: { type: "doc", content: [] } }] }]; await set("admin", "page", page.id, { layout: page.layout }) }
    kept.dashboard = await make("owner", "dashboard", { name: "Dagarnas översikt", layout: { tabs: [{ id: randomUUID(), title: "Nu", blocks: [{ id: randomUUID(), title: "Affärer", at: { row: 0, column: 0, rows: 4, columns: 4 }, type: "chart", looks: "number", ask: { kind: "deal" } }] }] } })
    const board = some("dashboard", `AND id <> '${kept.dashboard}'`); if (board) await set("owner", "dashboard", board, { name: "Omdöpt översikt" })
  }],
  [5, "settings, a phrase, a piece of news, two who are not the same, a key and a domain", async () => {
    await make("seller", "phrase", { name: "Tack", subject: "Tack för idag", text: "Hej {förnamn}" }); await make("admin", "news", { day: "2026-12-29", title: "Nytt i Scope", body: "Så här" })
    const [a, b] = rows<{ id: string }>("SELECT id FROM company WHERE trashed_at IS NULL ORDER BY md5(id::text) LIMIT 2"); await make("seller", "unlike", { one: a.id, other: b.id })
    const key = randomUUID(); await act("admin", "key.make", { id: key, name: "Bokföringen", role: "seller", hash: createHash("sha256").update("scope_days").digest("hex") })
    const setting = rows<{ id: string }>("SELECT id FROM setting WHERE name = 'company'")[0]; if (setting) await set("admin", "setting", setting.id, { value: "Dagarna Holding" })
    hand(`INSERT INTO domain (id, name, proven_at) VALUES (gen_random_uuid(), 'dagarna.example.test', now())`)
  }],
  [6, "a design, a mail and a kept section", async () => {
    const old = rows<{ id: string; content: any }>("SELECT id, content FROM design WHERE trashed_at IS NULL ORDER BY made_at LIMIT 1")[0]
    if (old) { kept.design = await make("owner", "design", { name: "Dagarnas utseende", content: old.content }); await set("owner", "design", old.id, { name: "Omdöpt utseende" }) }
    const draft = rows<{ id: string; content: any }>("SELECT id, content FROM draft WHERE trashed_at IS NULL ORDER BY made_at LIMIT 1")[0]
    if (draft) { kept.draft = await make("owner", "draft", { name: "Dagarnas mejl", design: kept.design, content: draft.content, list: kept.list, ground: "newsletter" }) }
  }],
  [6, "the inbox is read, set aside and dismissed", async () => {
    await act("seller", "inbox.mark", { what: `task:${kept.task}`, until: "2027-01-08T08:00:00Z" }); await act("seller", "inbox.mark", { what: `submission:${kept.vera}`, read: true })
    await set("seller", "submission", kept.vera, { state: "done" })
  }],
  [7, "the case is closed, the hold is over, and a second one stands", async () => {
    await change("owner", { kind: "hold", id: kept.hold, trash: true }); await set("recruiter", "application", kept.application, { stage: "lost", why_not: "not_now" })
    await make("recruiter", "hold", { held: kept.applicant, why: "Hela personen" })
    const old = some("application", "AND stage NOT IN ('hired', 'lost')"); if (old) { await set("recruiter", "application", old, { stage: "hired" }); kept.old_application = old }
  }],
  [8, "something of the first days is changed again, and links are moved", async () => {
    await set("seller", "person", kept.rut, { email: "rut.dag@dagarna.example.test", title: "Styrelseordförande" }); await set("seller", "deal", kept.deal, { name: "Drift i Umeå, år 1" })
    const about = rows<{ id: string }>(`SELECT id FROM about WHERE item = '${kept.note}' AND target = '${kept.deal}'`)[0]; await change("seller", { kind: "about", id: about.id, trash: true }); await make("seller", "about", { item: kept.note, target: kept.old_company })
    const file = rows<{ id: string }>(`SELECT id FROM file WHERE id = '${kept.file2}'`)[0]; await change("colleague", { kind: "file", id: file.id, trash: true }); await set("seller", "file", kept.file, { name: "Avtal, undertecknat.txt" })
    await set("seller", "task", kept.task, { state: "doing", owner: people.colleague.member })
  }],
]

const outside: Work[] = [
  [2, "a customer writes to the shared inbox and is answered, and writes again", async () => {
    const box = rows<{ address: string; forwards_to: string }>("SELECT address, forwards_to FROM mailbox WHERE trashed_at IS NULL LIMIT 1")[0]
    const mail = (nr: number, refers = "") => ({ raw: `From: Rut Dag <rut@dagarna.example.test>\r\nTo: ${box.address}\r\nSubject: ${refers ? "Re: " : ""}Om januari\r\nMessage-ID: <days-${nr}@dagarna.example.test>\r\n${refers}Date: ${new Date(now()).toUTCString()}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\nHej! Mejl ${nr}.\r\n`, to: [box.forwards_to] })
    await world("resend/arrive", mail(1)); const came = () => rows<{ thread: string; id: string }>(`SELECT thread, id FROM message WHERE message_id LIKE 'days-%' ORDER BY at`)
    await until("the mail is here", () => came().length === 1); kept.thread = came()[0].thread
    const senders = (await act("seller", "reply.senders")).senders; await act("seller", "reply.write", { thread: kept.thread, from: senders[0].address ?? senders[0].email ?? senders[0], text: "Hej Rut! Den 12 januari?" })
    await until("the answer has gone", () => rows(`SELECT 1 FROM reply r JOIN letter l ON l.id = r.letter WHERE r.thread = '${kept.thread}' AND l.sent_at IS NOT NULL`).length === 1)
    await world("resend/arrive", mail(2, "In-Reply-To: <days-1@dagarna.example.test>\r\nReferences: <days-1@dagarna.example.test>\r\n")); await until("the second is here", () => came().length === 2)
    await world("resend/arrive", { raw: `From: Ny Okänd <ny@okand.example.test>\r\nTo: ${box.address}\r\nSubject: Offert?\r\nMessage-ID: <days-9@okand.example.test>\r\n\r\nVad kostar det?\r\n`, to: [box.forwards_to] })
    await until("a stranger's too", () => came().length === 3)
  }],
  [6, "a mailing goes out, one waits for a later day, and Amazon reports", async () => {
    await act("owner", "mailings.turn", { to: "on" }); const look = await act("owner", "mailing.look", { draft: kept.draft })
    kept.mailing = (await act("owner", "mailing.write", { draft: kept.draft, from: look.senders[0].address ?? look.senders[0].email, seen: look.seen })).mailing
    await until("it has gone", () => rows(`SELECT 1 FROM mailing WHERE id = '${kept.mailing}'`).length === 1 && rows(`SELECT 1 FROM mailed c JOIN letter l ON l.id = c.letter WHERE c.mailing = '${kept.mailing}' AND l.sent_at IS NOT NULL`).length >= 1)
    const content = rows<{ content: any }>(`SELECT content FROM draft WHERE id = '${kept.draft}'`)[0].content; kept.draft2 = await make("owner", "draft", { name: "Senare mejl", design: kept.design, content, list: kept.list, ground: "newsletter" })
    const later = await act("owner", "mailing.look", { draft: kept.draft2 }); kept.waits = (await act("owner", "mailing.write", { draft: kept.draft2, from: later.senders[0].address ?? later.senders[0].email, at: "2027-03-01T08:00:00Z", seen: later.seen })).mailing
  }],
  [9, "the bookkeeping has a night", async () => { await act("admin", "kleer.night", {}); await until("the night is over", () => rows("SELECT 1 FROM night WHERE day >= current_date - 1").length > 0, 90_000) }],
]

async function works(days: number) {
  signed_in()
  let sorry = 0, done = 0
  const all = [...work, ...(CONTROL ? outside : [])], releases = (process.env.RELEASES ?? "").split("\n").filter(Boolean)
  for (let day = 1; day <= Math.max(days, ...all.map(([one]) => one)); day++) {
    if (CLOCK) { says(`${CLOCK} ${day}`, ""); await wait(2_500) }
    const release = day % 3 === 1 ? releases[Math.floor(day / 3) - 1] : undefined
    if (release) { says(release, ""); console.log(`day ${day}  another release`) }
    for (const [on, what, how] of all) {
      if (on !== day) continue
      const since = Date.now()
      await how().then(() => { done++; console.log(`day ${day}  ok    ${what}  ${Date.now() - since} ms`) }, (e) => { sorry++; console.log(`day ${day}  SORRY ${what}: ${e.message}`) })
    }
  }
  writeFileSync(KEPT || "/dev/null", JSON.stringify({ kept }, null, 1))
  console.log(`${done} pieces of work were done, ${sorry} were not`)
  process.exitCode = sorry ? 1 : 0
}

// ── What stands there ──

const EXCEPT = (process.env.EXCEPT ?? "").split(" ").filter(Boolean)
type Stands = Record<string, Record<string, Record<string, unknown>>>
/** Every record of every kind, the bytes of files by their hash, and how much history there is. What is sealed is another text each time, so only whether it is there is kept. */
function stands(): Stands {
  const kinds = rows<{ name: string; sealed: string[] }>("SELECT k.name, (SELECT coalesce(json_agg(f.name), '[]') FROM field f WHERE f.kind = k.name AND f.type = 'secret') AS sealed FROM kind k WHERE to_regclass(quote_ident(k.name)) IS NOT NULL ORDER BY 1"), all: Stands = {}
  for (const { name, sealed } of kinds) {
    const less = `to_jsonb(t) - '{${sealed.join(",")}}'::text[]${sealed.map((one) => ` || jsonb_build_object('${one}', t."${one}" IS NOT NULL)`).join("")}`
    all[name] = Object.fromEntries(lines<{ row: any }>(`SELECT ${less} AS row FROM "${name}" t`).map(({ row }) => [row.id, row]))
  }
  for (const id of EXCEPT) for (const kind of Object.values(all)) delete kind[id]
  // The world outside goes on sending while everything changes hands. Whoever rehearses that holds it against each other by itself.
  const strange = new Set(Object.values(all.submission ?? {}).filter((one) => one.source === "website:outside").map((one) => String(one.id)))
  for (const kind of Object.values(all)) for (const [id, one] of Object.entries(kind)) {
    const text = JSON.stringify(one)
    if (/website:outside|utanfor\.example\.test/.test(text) || (strange.size && text.match(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g)?.some((word) => strange.has(word)))) delete kind[id]
  }
  all.bytes = Object.fromEntries(lines<{ record: string; mark: string }>("SELECT record, encode(sha256(string_agg(bytes, ''::bytea ORDER BY n)), 'hex') AS mark FROM part GROUP BY record").map((one) => [one.record, one]))
  all.history = { all: rows("SELECT count(*) FROM change WHERE rule IS DISTINCT FROM 'move'")[0] }
  return all
}

/** Fields that say when and by whom a row was last written follow whatever else did. */
const STAMPS = new Set(["changed_at", "changed_by", "changed_via"])
function lost(before: Stands, after: Stands) {
  const said = new Map<string, string[]>(), says = (what: string, id: string) => said.set(what, [...(said.get(what) ?? []), id]), empty = (v: unknown) => v === null || v === undefined || v === false || (Array.isArray(v) && !v.length)
  for (const [kind, all] of Object.entries(before)) for (const [id, was] of Object.entries(all)) {
    const is = after[kind]?.[id]
    if (!is) { says(`${kind}: gone`, id); continue }
    // Who may read what is confidential is one of a list there, so the next pass makes them anew.
    if (kind === "holds" && was.role === "confidential" && Object.values(after.holds).some((one) => one.role === "confidential" && one.member === was.member && !one.trashed_at)) continue
    if (!was.trashed_at && is.trashed_at) { says(`${kind}: in the trash now`, id); continue }
    for (const [field, value] of Object.entries(was)) if (!STAMPS.has(field) && JSON.stringify(value) !== JSON.stringify(is[field]) && !(empty(value) && empty(is[field]))) says(`${kind}.${field}: ${empty(is[field]) ? "empty" : empty(value) ? "filled" : "another"}`, id)
  }
  for (const [kind, all] of Object.entries(after)) for (const [id, is] of Object.entries(all)) if (!before[kind]?.[id]) says(`${kind}: new${is.trashed_at ? " in the trash" : ""}`, id)
  return said
}

/** What differs and means nothing to anybody, each with why. */
const NOTHING: Record<string, string> = {
  "about.made_by": "a link that a rule has made says the rule, and no longer whose note it was", "address.made_at": "the old program never wrote down when an address came", "submission.made_at": "it is when it was received",
  "consent.made_at": "it is when it was said", "consent.told_by": "one way of saying it is called otherwise there", "mailed.made_at": "it is when the letter was made", "letter.handed_at": "it is when the letter had gone", "letter.held": "one that never left says why",
  "mailed.held": "one that never left says why", "deal.place": "nobody has moved the card", "application.place": "nobody has moved the card", "opening.place": "nobody has moved the card", "member.language": "it is the language of the others now", "pass.ends_at": "one that never ended does",
  "pass.used_at": "somebody was at work in that very moment", "domain.proven_at": "it is when the row was written", "history.count": "what `move` puts away has a line", "hold: new in the trash": "one that is over stands twice in the history", "task: new in the trash": "the old bookkeeping knows by it what has been asked already", "pass: new": "somebody has signed in there since", "holds: new": "who may read what is confidential is one of a list there",
  "measured: new": "it has another id", "company.logo_of": "the new Scope goes on fetching logos until it goes back", "mailing.stopped_at": "it waited, and is stopped",
}

// ── The old program ──

const old = (text: string) => says(OLD_SQL, text)
let cookie = ""
/** A colleague who may see everything, in a window of the old program. */
function in_the_old_one() {
  const token = `sess_${createHash("sha256").update(`${Date.now()} ${Math.random()}`).digest("hex")}`
  old(`INSERT INTO core."userSession" ("tokenHash", "userId", "workspaceId", "userWorkspaceId", "authProvider", "expiresAt", "lastActiveAt") SELECT encode(sha256('${token}'), 'hex'), w."userId", w."workspaceId", w.id, 'google', now() + interval '90 days', now()
    FROM core."userWorkspace" w JOIN core."roleTarget" t ON t."userWorkspaceId" = w.id JOIN core.role r ON r.id = t."roleId" WHERE w."deletedAt" IS NULL ORDER BY r."canUpdateAllSettings" DESC, w.id LIMIT 1`)
  cookie = `twenty-session=${token}; __Host-twenty-session=${token}`
}
async function graph(query: string, variables: unknown = {}): Promise<any> {
  const got = await fetch(`${OLD_API}/graphql`, { method: "POST", headers: { cookie, origin: process.env.OLD_ORIGIN ?? OLD_API, "content-type": "application/json" }, body: JSON.stringify({ query, variables }) }), said = await got.json().catch(() => ({ errors: got.status }))
  if (said.errors) throw new Error(JSON.stringify(said.errors).slice(0, 400))
  return said.data
}
/** All that it shows of one sort, and with `trashed` also what lies in the trash. */
async function shows(many: string, fields: string): Promise<Record<string, any>> {
  const all: Record<string, any> = {}
  for (let after: string | undefined; ; ) {
    const { edges, pageInfo } = (await graph(`query($after: String) { ${many}(first: 200, after: $after) { edges { node { id ${fields} } } pageInfo { hasNextPage endCursor } } }`, { after }))[many]
    for (const { node } of edges) all[node.id] = node
    if (!pageInfo.hasNextPage) return all
    after = pageInfo.endCursor
  }
}
const text = (value: unknown) => (value === null || value === undefined || (Array.isArray(value) && !value.length) ? "" : Array.isArray(value) ? value.map(String).sort().join(" ") : String(value).trim())
const digits = (value: unknown) => text(value).replace(/[^0-9]/g, "").replace(/^0+/, ""), low = (value: unknown) => text(value).toLowerCase()
const day_there = (value: unknown) => (value ? new Date(String(value)).toLocaleDateString("sv", { timeZone: "Europe/Stockholm" }) : ""), moment = (value: unknown) => (value ? String(Date.parse(String(value))) : "")
const STAGES: Record<string, string> = { MEETING_SCHEDULED: "meeting", CLOSED_WON: "won", CLOSED_LOST: "lost" }, STATES: Record<string, string> = { IN_PROGRESS: "doing" }
/** Written down by hand from what people see on both sides, and not from what `move` says. Each is what the old one shows and what the new one had. */
const SAME: Record<string, [many: string, fields: string, pairs: Record<string, [(o: any) => string, (n: any) => string]>]> = {
  member: ["workspaceMembers", "name { firstName lastName } userEmail", { name: [(o) => text(`${text(o.name?.firstName)} ${text(o.name?.lastName)}`), (n) => text(`${text(n.given)} ${text(n.family)}`)], email: [(o) => low(o.userEmail), (n) => low(n.email)] }],
  company: ["companies", "name domainName { primaryLinkUrl } address { addressStreet1 addressPostcode addressCity } accountOwnerId masterAccountId customerRelationship annualRevenue { amountMicros currencyCode }", {
    name: [(o) => text(o.name), (n) => text(n.name)], city: [(o) => text(o.address?.addressCity), (n) => text(n.city)], street: [(o) => text(o.address?.addressStreet1), (n) => text(n.street)], owner: [(o) => text(o.accountOwnerId), (n) => text(n.owner)], parent: [(o) => text(o.masterAccountId), (n) => text(n.parent)],
    domain: [(o) => low(o.domainName?.primaryLinkUrl).replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").replace(/[/?#].*/, ""), (n) => low(n.domain)], customer: [(o) => low(o.customerRelationship), (n) => text(n.customer)], revenue: [(o) => text(o.annualRevenue?.amountMicros && Number(o.annualRevenue.amountMicros) / 1e6), (n) => text(n.revenue && Number(n.revenue.amount))],
  }],
  person: ["people", "name { firstName lastName } emails { primaryEmail additionalEmails } phones { primaryPhoneNumber primaryPhoneCallingCode } jobTitle companyId automatedEmailBlock candidateStatus", {
    name: [(o) => text(`${text(o.name?.firstName)} ${text(o.name?.lastName)}`), (n) => text(`${text(n.given)} ${text(n.family)}`)], email: [(o) => low(o.emails?.primaryEmail), (n) => low(n.email)], more: [(o) => low(text(o.emails?.additionalEmails)), (n) => low(text(n.more_emails))], title: [(o) => text(o.jobTitle), (n) => text(n.title)], company: [(o) => text(o.companyId), (n) => text(n.company)],
    phone: [(o) => digits(o.phones?.primaryPhoneNumber).slice(-7), (n) => digits(n.phone).slice(-7)], blocked: [(o) => String(!!o.automatedEmailBlock), (n) => String(!!n.blocked_at)], candidate: [(o) => low(o.candidateStatus), (n) => text(n.candidate)],
  }],
  deal: ["opportunities", "name companyId pointOfContactId ownerId salesStage amount { amountMicros currencyCode } closeDate", {
    name: [(o) => text(o.name), (n) => text(n.name)], company: [(o) => text(o.companyId), (n) => text(n.company)], contact: [(o) => text(o.pointOfContactId), (n) => text(n.contact)], owner: [(o) => text(o.ownerId), (n) => text(n.owner)], stage: [(o) => STAGES[o.salesStage] ?? low(o.salesStage), (n) => text(n.stage)], closes: [(o) => day_there(o.closeDate), (n) => text(n.closes)],
    amount: [(o) => o.amount?.amountMicros == null ? "" : `${Number(o.amount.amountMicros) / 1e6} ${o.amount.currencyCode}`, (n) => text(n.amount && `${Number(n.amount.amount)} ${n.amount.currency}`)],
  }],
  note: ["notes", "title bodyV2 { markdown }", { body: [(o) => text(o.bodyV2?.markdown).replace(/https?:\/\/\S+/g, ""), (n) => text(n.body).replace(/https?:\/\/\S+|\/file\/\S+/g, "")] }],
  task: ["tasks", "title status assigneeId dueAt", { title: [(o) => text(o.title), (n) => text(n.title)], state: [(o) => STATES[o.status] ?? low(o.status), (n) => text(n.state)], owner: [(o) => text(o.assigneeId), (n) => text(n.owner)], due: [(o) => moment(o.dueAt), (n) => moment(n.due)] }],
  opening: ["recruitingJobs", "name status companyId", { name: [(o) => text(o.name), (n) => text(n.name)], state: [(o) => low(o.status), (n) => text(n.state)], company: [(o) => text(o.companyId), (n) => text(n.company)] }],
  application: ["jobApplications", "name stage personId recruitingJobId lostReason", { name: [(o) => text(o.name), (n) => text(n.name)], stage: [(o) => low(o.stage), (n) => text(n.stage)], person: [(o) => text(o.personId), (n) => text(n.person)], opening: [(o) => text(o.recruitingJobId), (n) => text(n.opening)], why_not: [(o) => low(o.lostReason), (n) => text(n.why_not)] }],
  form: ["websiteForms", "name status followUpOwnerId", { name: [(o) => text(o.name), (n) => text(n.name)], state: [(o) => low(o.status), (n) => text(n.state)], owner: [(o) => text(o.followUpOwnerId), (n) => text(n.owner)] }],
  list: ["messageLists", "name", { name: [(o) => text(o.name), (n) => text(n.name)] }],
  listed: ["messageListMembers", "listId personId", { list: [(o) => text(o.listId), (n) => text(n.list)], person: [(o) => text(o.personId), (n) => text(n.person)] }],
}
/** What stands in a record is only told when somebody asks for it with VALUES, since the company may be a real one. */
const value = (it: string) => (process.env.VALUES ? JSON.stringify(it).slice(0, 60) : it ? "something else" : "nothing")
async function shown(all: Stands) {
  in_the_old_one()
  let off = 0, held = 0
  const says = (what: string) => { off++; if (off <= 60) console.log(`  ${what}`) }
  for (const [kind, [many, fields, pairs]] of Object.entries(SAME)) {
    const there = await shows(many, fields), here = Object.fromEntries(Object.entries(all[kind]).filter(([, one]) => !one.trashed_at && !one.left_at)), before = off
    for (const id of Object.keys(here)) if (!there[id]) says(`${kind} ${id} is not shown there`)
    for (const id of EXCEPT) delete there[id], delete here[id]
    for (const [id, o] of Object.entries(there)) {
      if (!here[id]) { says(`${kind} ${id} is shown there, and here it was ${all[kind][id] ? "in the trash" : "not"}`); continue }
      for (const [field, [has, had]] of Object.entries(pairs)) if (has(o) !== had(here[id])) says(`${kind} ${id} ${field}: ${value(has(o))} there, ${value(had(here[id]))} here`); else held++
    }
    console.log(`${kind}: ${Object.keys(there).length} shown there, ${off - before} otherwise than here`)
  }
  console.log(`${held} values are shown there as they were here, and ${off} are not`)
  process.exitCode = off ? 1 : 0
}

/** Some days in the old program after it has everything again. */
async function there() {
  in_the_old_one()
  const { kept } = JSON.parse(readFileSync(KEPT, "utf8")), id = randomUUID
  const does = async (what: string, input: string) => { await graph(`mutation { ${what}(${input}) { id } }`) }
  const person = id(), company = id(), note = id()
  await does("createCompany", `data: { id: "${company}", name: "Efteråt AB" }`); await does("createPerson", `data: { id: "${person}", name: { firstName: "Eva", lastName: "Efteråt" }, companyId: "${company}", emails: { primaryEmail: "eva@efterat.example.test" } }`)
  await does("updateCompany", `id: "${kept.company}", data: { name: "Dagarna AB igen" }`); await does("updateOpportunity", `id: "${kept.deal}", data: { name: "Drift i Umeå, år 2" }`); await does("updateTask", `id: "${kept.task}", data: { status: DONE }`)
  await does("createNote", `data: { id: "${note}", title: "Skriven efteråt", bodyV2: { markdown: "Skriven efteråt" } }`); await does("createNoteTarget", `data: { id: "${id()}", noteId: "${note}", targetCompanyId: "${kept.company}" }`)
  await does("deletePerson", `id: "${kept.ove}"`); await does("destroyPerson", `id: "${kept.ove}"`); await does("deleteOpportunity", `id: "${kept.old_deal}"`)
  writeFileSync(KEPT, JSON.stringify({ kept: { ...kept, after_company: company, after_person: person, after_note: note } }, null, 1))
  console.log("Some days have been worked in the old Scope")
}

/** And when everything has gone over once more: what was made in either is there once, and nothing leaves that had waited. */
function once_more() {
  const { kept } = JSON.parse(readFileSync(KEPT, "utf8")), holds = (what: string, it: boolean) => { console.log(it ? "ok  " : "FAIL", what); if (!it) process.exitCode = 1 }, one = (text: string) => sql(`SELECT ${text}`)
  holds("what was written in the old Scope since is here", one(`(SELECT name FROM company WHERE id = '${kept.company}') || (SELECT name FROM deal WHERE id = '${kept.deal}') || (SELECT state FROM task WHERE id = '${kept.task}') || (SELECT family FROM person WHERE id = '${kept.after_person}') || (SELECT body FROM note WHERE id = '${kept.after_note}')`) === "Dagarna AB igenDrift i Umeå, år 2doneEfteråtSkriven efteråt")
  const erased = [kept.erased, kept.erased_old, kept.erased_company, kept.ove].filter(Boolean).map((id) => `'${id}'`).join(", "), schema = old(`SELECT quote_ident("databaseSchema") FROM core.workspace WHERE "deletedAt" IS NULL`)
  holds("whoever was erased here or there is on neither side", one(`count(*) FROM record WHERE id IN (${erased})`) === "0" && old(`SELECT count(*) FROM (SELECT id FROM ${schema}.person UNION ALL SELECT id FROM ${schema}.company) x WHERE id IN (${erased})`) === "0")
  holds("nothing waits to leave", one("count(*) FROM job WHERE state = 'waiting' AND timer IS NULL AND does ~ '^(letter|mailing|reply)[.]|^mail[.]send'") === "0")
  holds("nobody got a letter twice", one("count(*) FROM (SELECT 1 FROM mailed c JOIN letter l ON l.id = c.letter WHERE l.sent_at IS NOT NULL GROUP BY c.mailing, lower(l.recipient) HAVING count(*) > 1) x") === "0")
  if (kept.waits) holds("the mailing that waited is stopped", one(`stopped_at IS NOT NULL FROM mailing WHERE id = '${kept.waits}'`) === "t")
  holds("what only the new Scope has is still here", one(`(SELECT count(*) FROM view WHERE id = '${kept.view}' AND trashed_at IS NULL) + (SELECT count(*) FROM sealed WHERE id = '${kept.sealed}') + (SELECT count(*) FROM company WHERE c_number IS NOT NULL) + (SELECT count(*) FROM hold WHERE held = '${kept.applicant}' AND trashed_at IS NULL)`) === "5")
}

const [verb, ...args] = process.argv.slice(2)
if (verb === "work") await works(Number(args[0] ?? 10))
else if (verb === "keep") writeFileSync(args[0], JSON.stringify(stands()))
else if (verb === "lost") {
  const [before, after] = args.slice(0, 2).map((one) => JSON.parse(readFileSync(one, "utf8")) as Stands), said = args[2] ? readFileSync(args[2], "utf8").split("\n") : undefined
  let silent = 0
  for (const [what, ids] of [...lost(before, after)].sort(([a], [b]) => a.localeCompare(b))) {
    const [, kind, field] = what.match(/^(\w+)(?:\.(\w+))?/)!, named = !said || ids.every((id) => said.some((line) => line.includes(id) && (!field || line.endsWith(`: ${field}`) || !line.includes("not go back whole")))), nothing = NOTHING[what] ?? NOTHING[`${kind}.${field}`]
    if (!named && !nothing) silent++
    console.log(`${String(ids.length).padStart(6)}  ${what}   ${named ? (said ? "it is named" : "") : nothing ? `it means nothing: ${nothing}` : `NOBODY SAID SO: ${ids.slice(0, 5).join(" ")}`}`)
  }
  process.exitCode = silent ? 1 : 0
} else if (verb === "shown") await shown(JSON.parse(readFileSync(args[0], "utf8")))
else if (verb === "there") await there()
else if (verb === "after") once_more()
else { console.log(readFileSync(import.meta.filename, "utf8").split("\n").filter((line) => line.startsWith("//     ")).map((line) => line.slice(3)).join("\n")); process.exit(2) }
