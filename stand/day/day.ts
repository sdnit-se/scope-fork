#!/usr/bin/env bun
// A day's work in the invented company, done in a browser by everybody who works there: what each step says on the screen, what it stores and
// how long it takes, and how that differs from the same day in the old program.
//
//     ./start company anew -- stand/day/day.ts                      all of it
//     ./start company anew -- stand/day/day.ts --only='a contact|a note'     the steps with these words
//     ./start company anew -- stand/day/day.ts --walk               no work, but every page that a menu leads to, as each of them
//
// .look/day gets `day.json` with everything that was seen, and a picture of each page that somebody was stuck on. A step that fails does not
// keep the rest from being done. The record of the old program's day lies beside the company, in COMPANY/day. It is made once, so the
// clock of Scope and of the browser goes back to when that was. Another place to work in, such as the old program itself, is a file with a
// `Side`: day.ts SIDE.json [--against=OTHER/day.json] [--out=FOLDER].
//
// `open.md` beside this is what did not hold when it was last written, by the part of Scope that it belongs to. `--list` writes it anew, and
// open.ts reads what an earlier run has seen again.
import { createHmac } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import type { Page } from "playwright-core"
import { changes, timeless, type Rows } from "./compare.ts"
import { again, APPLICATION, COMPANY, DEAL, go, id, LIST, PERSON, press, rest, shifted, TASK, took, wait, watch } from "./hands.ts"
import { differs, holds, list, says_so, type Day, type Done } from "./open.ts"
import { outside } from "./outside.ts"
import { steps, type Who } from "./steps.ts"

interface Side {
  origin: string
  old?: boolean
  /** How each comes in: with a password in the old program, or with the session that `start` has made. */
  people: { who: Who; email?: string; password?: string; session?: string }[]
  /** How the website signs what visitors write, and what it calls its form. */
  site: { headers: string; key: string; secret: string; form: string }
  /** The new program's database that holds what was done, and a command that brings it up to date first. */
  database?: string
  settle?: string
}

const root = `${import.meta.dir}/../..`, company = process.env.COMPANY ?? `${process.env.HOME}/work/company`, args = process.argv.slice(2)
const said = (name: string) => args.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3), read = (path: string) => JSON.parse(readFileSync(path, "utf8"))
const file = args.find((one) => !one.startsWith("--")), out = said("out") ?? `${root}/.look/day`, only = said("only")
const walks = args.includes("--walk"), kept = walks ? "walk.json" : "day.json"
const against = said("against") ?? (!file && existsSync(`${company}/day/${kept}`) ? `${company}/day/${kept}` : undefined), other: Day | undefined = against && read(against)
/** What the website calls its form for questions, and the folders of the menu, in this company. */
const { form, folders }: { form: string; folders: string[] } = existsSync(`${company}/site.json`) ? read(`${company}/site.json`) : { form: "website:contact", folders: [] }
const side: Side = file ? read(file) : {
  origin: process.env.SCREENS!, database: process.env.SCOPE_DATABASE_URL, site: { headers: "x-scope", key: "website", secret: "start-website", form },
  people: ["seller", "colleague", "recruiter", "marketer", "admin"].map((who) => ({ who, session: `start-${who}` })),
}

if (!process.env.IN_DAY) {
  await Bun.$`bun install --silent --frozen-lockfile`.cwd(import.meta.dir)
  const clock = process.env.FAKETIME_TIMESTAMP_FILE, back = other && clock ? Math.floor((Date.now() - other.began) / 1000) : 0
  if (clock) writeFileSync(clock, `-${back}`)
  await wait(1_500)
  // What Scope does every minute was due by the later clock, and comes as soon by this one.
  if (back && side.database) { const sql = new Bun.SQL(side.database, { max: 1 }); await sql`UPDATE call SET due = due - make_interval(secs => ${back}) WHERE timer IS NOT NULL AND answer IS NULL`; await sql.close() }
  // Chromium drops what it is loading whenever a network comes or goes, as with each container that somebody starts. So where there is
  // `pasta` it gets a network of its own, with only these ports in it.
  const ports = [...new Set([...`${JSON.stringify(side)} ${process.env.SCOPE_ADDRESS} ${process.env.CONTROL} ${process.env.OUTSIDE}`.matchAll(/(?:localhost|127\.0\.0\.1):(\d+)/g)].map((one) => one[1]))]
  const child = Bun.spawn([...(Bun.which("pasta") ? ["pasta", "--config-net", "--quiet", "-4", "-T", ports.join(","), "--"] : []), process.execPath, ...process.argv.slice(1)], { env: { ...process.env, IN_DAY: String(-back * 1000) }, stdio: ["ignore", "inherit", "inherit"] })
  await child.exited
  if (clock) writeFileSync(clock, "+0")
  process.exit(child.exitCode ?? 1)
}
;(0, eval)(shifted(Number(process.env.IN_DAY)))
mkdirSync(out, { recursive: true })
const day: Day = { began: Date.now(), steps: [] }

/** Everything in the database but the history and the program's own. */
async function rows(): Promise<Rows> {
  if (!side.database) return new Map()
  if (side.settle) {
    const child = Bun.spawn(["bash", "-c", side.settle], { stdout: "ignore", stderr: "pipe" }), sorry = await new Response(child.stderr).text()
    if (await child.exited) throw new Error(sorry.slice(-600))
  }
  const sql = new Bun.SQL(side.database, { max: 1 }), all: Rows = new Map()
  for (const { name } of await sql`SELECT name FROM kind WHERE name NOT IN ('kind', 'field', 'rights', 'role', 'pass', 'setting') ORDER BY name`) for (const { row } of await sql.unsafe(`SELECT to_jsonb(t) AS row FROM "${name}" t`)) all.set(row.id, { kind: name, row })
  await sql.close()
  return all
}

if (existsSync(`${process.env.HOME}/work/browsers`)) process.env.PLAYWRIGHT_BROWSERS_PATH ??= `${process.env.HOME}/work/browsers`
const { chromium } = await import("playwright-core"), browser = await chromium.launch()
/** Everybody's own browser, and that on their phone. */
type At = Who | `${Who} on a phone`
const pages = new Map<At, Page>(), sorry = new Map<At, Error>(), names = new Map<string, string>()

/** How much further on it is than when the day began to be done, and how it comes to be. Everybody then comes back with a browser of their own. */
let ahead = 0
async function later(ms: number) {
  ahead += ms
  ;(0, eval)(shifted(ms))
  writeFileSync(process.env.FAKETIME_TIMESTAMP_FILE!, `${Math.round((Number(process.env.IN_DAY) + ahead) / 1000)}`.replace(/^(?=\d)/, "+"))
  await wait(1_500)
  for (const page of pages.values()) await page.context().close()
  pages.clear()
}

/** A browser of its own, where nobody is signed in. */
async function browse(phone = false): Promise<Page> {
  const context = await browser.newContext({ baseURL: side.origin, locale: "sv-SE", timezoneId: "Europe/Stockholm", ...(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }) })
  context.setDefaultTimeout(process.env.BUILT ? 15_000 : 60_000) // A front end that is being written takes its time.
  // The old front end asks other companies for logos. Nothing in this world is theirs to know.
  await context.route((url) => url.protocol.startsWith("http") && url.origin !== side.origin && (side.old || !["localhost", "127.0.0.1"].includes(url.hostname)), (route) => route.abort())
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const page = await context.newPage()
  await page.addInitScript(shifted(Number(process.env.IN_DAY) + ahead))
  await watch(page)
  return page
}

async function signIn(who: At): Promise<Page> {
  const person = side.people.find((one) => who.startsWith(one.who))!, phone = who.endsWith("phone"), page = await browse(phone), since = performance.now()
  pages.set(who, page)
  // Whoever comes first to a front end that is being written waits until all of it has been read.
  await page.goto(person.session ? `${process.env.CONTROL}/in?pass=${person.session}&to=${encodeURIComponent(side.origin)}` : "/", { waitUntil: "commit", timeout: 300_000 })
  if (person.password) {
    await page.getByPlaceholder("E-post").fill(person.email!)
    await page.keyboard.press("Enter")
    await page.locator("input[type=password]").fill(person.password)
    await page.keyboard.press("Enter")
  }
  if (phone) await page.waitForURL((url) => url.pathname.length > 1 && !url.pathname.startsWith("/welcome"))
  else await page.locator("a[href^='/objects/']").first().waitFor({ timeout: process.env.BUILT ? 30_000 : 300_000 })
  await rest(page, since)
  return page
}

/** Whoever cannot get in has said so once, and is stuck in every step after that. */
const as = async (who: At) => {
  if (sorry.has(who)) throw sorry.get(who)
  if (!pages.has(who)) await signIn(who).catch((e) => { sorry.set(who, new Error(`The ${who} is not signed in.`)); throw e })
  return pages.get(who)!
}

const visits = async (body: object) => {
  const text = JSON.stringify({ ...body, sourceFormId: side.site.form }), at = Math.floor(Date.now() / 1000), mark = createHmac("sha256", side.site.secret).update(`${at}.${text}`).digest("hex")
  const got = await fetch(`${process.env.SCOPE_ADDRESS && !side.old ? process.env.SCOPE_ADDRESS : side.origin}/marketing/intake/v1/submissions`, { method: "POST", body: text, headers: { "content-type": "application/json", [`${side.site.headers}-key`]: side.site.key, [`${side.site.headers}-signature`]: `t=${at},v1=${mark}` } })
  if (got.status !== 202) throw new Error(`The website got ${got.status}: ${(await got.text()).slice(0, 200)}`)
}

/** What the page says once it says the same twice. */
const look = async (page: Page) => {
  await page.getByRole("region", { name: "Aviseringar" }).getByRole("status").first().waitFor({ state: "hidden", timeout: 15_000 }).catch(() => {})
  // What stands in a frame is on the page for whoever looks.
  const says = async () => timeless((await Promise.all(page.frames().map((one) => one.locator("body").ariaSnapshot().catch(() => "")))).join("\n"), day.began)
  let was = await says()
  for (const since = Date.now(); Date.now() - since < 20_000; ) {
    await wait(other ? 300 : 1_500)
    const now = await says()
    if (now === was) break
    was = now
  }
  return was
}

/** Has an operation done from the page of whoever it is, as an agent of theirs would. */
const asks = (who: Who) => async (what: string, input: unknown = {}) => (await as(who)).evaluate(async ([what, input]) => {
  const got = await fetch("/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ steps: [{ do: what, with: input }] }) }), said = await got.json()
  if (!got.ok) throw new Error(said.sentence)
  return said.answers[0]
}, [what, input] as const)

const world = async (what: string, body?: unknown) => {
  const got = await fetch(`${process.env.CONTROL}/${what}`, body === undefined ? {} : { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) })
  if (!got.ok) throw new Error(`The stand said ${got.status}: ${await got.text()}`)
  return got.json()
}

let before = walks ? new Map() : await rows()

async function does(step: string, part: string, who: Who, how: () => Promise<Page | void>) {
  const it: Done = { step, part, screen: "", stored: [], ms: 0 }, then = other?.steps.find((one) => one.step === step), since = performance.now()
  for (const page of pages.values()) took.set(page, 0)
  const page = (await how().catch((e) => { it.stuck = String(e.message).split("\n").slice(0, 3).join(" ").trim() })) ?? pages.get(who)
  if (it.stuck) await page?.screenshot({ path: `${out}/${day.steps.length + 1}.png` }).catch(() => {})
  if (page && !it.stuck) {
    it.ms = Math.round(took.get(page) ?? performance.now() - since)
    // Some of what a page says is worked out after the work itself.
    const wrong = async () => { it.screen = await look(page); return then && !then.stuck && differs(then, it, names, day.began).screen.length }
    for (const since = Date.now(); (await wrong()) && Date.now() - since < 8_000; ) await wait(500)
    // What is right only when the page has been loaded again was not heard of live.
    if (await wrong()) { await again(page).catch(() => {}); it.reloaded = await look(page) }
  }
  const after = await rows()
  it.stored = changes(before, after)
  before = after
  tells(it, then)
}

function tells(it: Done, then?: Done) {
  day.steps.push(it)
  console.log(says_so(it, then, names, day.began))
  writeFileSync(`${out}/${kept}`, JSON.stringify(day, null, 1))
}

/** Every address that the menus lead somebody to in the old program, and one record of each kind. */
async function ways(page: Page): Promise<string[]> {
  const links = async () => (await page.locator("a[href^='/']").evaluateAll((all) => all.map((one) => one.getAttribute("href")!))).filter((one) => !/^\/object\/|\/settings\/objects\/.*\/./.test(one))
  for (const name of folders) await press(page, name).catch(() => {})
  const all = await links()
  await go(page, "/settings/profile")
  for (let from = 0; from < 2; from++) all.push(...(await links()))
  const kinds: [string, string, number[]][] = [["company", COMPANY, [3, 100]], ["person", PERSON, [5, 70, 200]], ["opportunity", DEAL, [3, 14]], ["task", TASK, [6]], ["note", "00e", [2]], ["recruitingJob", "010", [1]], ["jobApplication", APPLICATION, [1, 7]], ["messageList", LIST, [0]], ["websiteForm", "013", [0]]]
  return [...new Set([...all.filter((one) => !/^\/object\/|logout/.test(one)), ...kinds.flatMap(([kind, of, some]) => some.map((n) => `/object/${kind}/${id(of, n)}`)), "/settings/objects/companies", "/settings/objects/people"])]
}

/** The part of Scope that an address belongs to. */
const PARTS: [RegExp, string][] = [
  [/^\/objects\/dashboards|^\/object\/dashboard/, "dashboards"], [/^\/objects\/(recruiting|jobApp)|^\/object\/(recruiting|jobApp)/, "recruitment"], [/^\/objects\//, "lists"], [/^\/object\//, "record-page"],
  [/^\/settings\/(members|roles|general|workspace)/, "colleagues"], [/^\/settings\/objects/, "shape"], [/^\/settings\/(accounts|mail-sorting)/, "gmail"], [/^\/settings\/(profile|experience|security)/, "signin"], [/^\/settings\/(developers|api|mcp|ai)/, "agents"], [/^\/settings/, "front-start"],
  [/mail/, "designer"], [/inbox/, "inbox"], [/forms/, "forms"], [/news/, "news"], [/access|welcome/, "colleagues"],
]

if (walks) {
  await Promise.all((["seller", "recruiter", "marketer", "admin"] as Who[]).map(async (who): Promise<unknown> => {
    const page = await as(who).catch((e) => tells({ step: `${who} signs in`, part: "front-start", stuck: String(e.message).split("\n").slice(0, 3).join(" "), screen: "", stored: [], ms: 0 }))
    if (!page) return pages.get(who)?.screenshot({ path: `${out}/${who}.png` })
    const all = other ? other.steps.map((one) => one.step).filter((one) => one.startsWith(`${who} at `)).map((one) => one.slice(who.length + 4)) : await ways(page)
    for (const to of all) {
      const step = `${who} at ${to}`, then = other?.steps.find((one) => one.step === step), it: Done = { step, part: PARTS.find(([one]) => one.test(to))?.[1] ?? "menu", screen: "", stored: [], ms: 0 }
      if (only && !new RegExp(only).test(step)) continue
      took.set(page, 0)
      await go(page, to).catch(() => go(page, to)).catch((e) => { it.stuck = String(e.message).split("\n")[0] })
      it.ms = Math.round(took.get(page) ?? 0)
      const wrong = async () => { it.screen = await look(page); return then && !then.stuck && differs(then, it, names, day.began).screen.length }
      for (const since = Date.now(); (await wrong()) && Date.now() - since < 3_000; ) await wait(300)
      tells(it, then)
    }
  }))
}

const met = new Set<Who>()
for (const [who, what, part, how] of walks ? [] : side.old ? steps : [...steps, ...outside]) {
  if (only && !new RegExp(only).test(`${who} ${what}`)) continue
  if (!met.has(who)) {
    met.add(who)
    await does(`${who} signs in`, "front-start", who, () => as(who))
    await does(`${who} opens every folder of the menu`, "menu", who, async () => { const page = await as(who); for (const name of folders) if (await page.getByText(name, { exact: true }).first().isVisible()) await press(page, name) })
  }
  await does(`${who} ${what}`, part, who, async () => how({ page: await as(who), as, phone: () => as(`${who} on a phone`), stranger: () => browse(), later, old: !!side.old, visits, world, asks: asks(who) }))
}
await browser.close()
if (args.includes("--list")) list(out, against ? against.replace(/[^/]*$/, "") : undefined)
const hold = holds(day, other)
console.log(`${hold} of ${day.steps.length} steps hold.`)
