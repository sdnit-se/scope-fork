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
// `open.md` beside this is what did not hold when it was last written, by the part of Scope that it belongs to. `--list` writes it anew.
import { createHmac } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import type { Page } from "playwright-core"
import { changes, screens, stored, timeless, type Change, type Rows } from "./compare.ts"
import { again, APPLICATION, COMPANY, DEAL, go, id, LIST, PERSON, press, rest, shifted, TASK, took, wait, watch } from "./hands.ts"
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
export interface Done { step: string; part: string; stuck?: string; screen: string; stored: Change[]; ms: number; differs?: { screen: string[]; live: string[]; stored: string[] } }
export interface Day { began: number; steps: Done[] }

const root = `${import.meta.dir}/../..`, company = process.env.COMPANY ?? `${process.env.HOME}/work/company`, args = process.argv.slice(2)
const said = (name: string) => args.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3), read = (path: string) => JSON.parse(readFileSync(path, "utf8"))
const file = args.find((one) => !one.startsWith("--")), out = said("out") ?? `${root}/.look/day`, only = said("only")
const walks = args.includes("--walk"), kept = walks ? "walk.json" : "day.json"
const against = said("against") ?? (!file && existsSync(`${company}/day/${kept}`) ? `${company}/day/${kept}` : undefined), other: Day | undefined = against && read(against)
/** What the website calls its form for questions, and the folders of the menu, in this company. */
const { form, folders }: { form: string; folders: string[] } = existsSync(`${company}/site.json`) ? read(`${company}/site.json`) : { form: "website:contact", folders: [] }
/** Where the menu is what somebody looks at. */
const menu = (step: string) => /signs in$|folder of the menu$|at \/settings\/profile$/.test(step)
const side: Side = file ? read(file) : {
  origin: process.env.SCREENS!, database: process.env.SCOPE_DATABASE_URL, site: { headers: "x-scope", key: "website", secret: "start-website", form },
  people: ["seller", "colleague", "recruiter", "marketer", "admin"].map((who) => ({ who, session: `start-${who}` })),
}

if (!process.env.IN_DAY) {
  await Bun.$`bun install --silent --frozen-lockfile`.cwd(import.meta.dir)
  const clock = process.env.FAKETIME_TIMESTAMP_FILE, back = other && clock ? Math.floor((Date.now() - other.began) / 1000) : 0
  if (clock) writeFileSync(clock, `-${back}`)
  await wait(1_500)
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

async function signIn(who: At): Promise<Page> {
  const person = side.people.find((one) => who.startsWith(one.who))!, phone = who.endsWith("phone")
  const context = await browser.newContext({ baseURL: side.origin, locale: "sv-SE", timezoneId: "Europe/Stockholm", ...(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } }) })
  context.setDefaultTimeout(60_000)
  // The old front end asks other companies for logos. Nothing in this world is theirs to know.
  await context.route((url) => url.protocol.startsWith("http") && url.origin !== side.origin && (side.old || !["localhost", "127.0.0.1"].includes(url.hostname)), (route) => route.abort())
  if (person.session) await context.addCookies([{ name: "scope", value: person.session, url: side.origin }])
  const page = await context.newPage(), since = performance.now()
  await page.addInitScript(shifted(Number(process.env.IN_DAY)))
  await watch(page)
  pages.set(who, page)
  // Whoever comes first to a front end that is being written waits until all of it has been read.
  await page.goto("/", { waitUntil: "commit", timeout: 300_000 })
  if (person.password) {
    await page.getByPlaceholder("E-post").fill(person.email!)
    await page.keyboard.press("Enter")
    await page.locator("input[type=password]").fill(person.password)
    await page.keyboard.press("Enter")
  }
  if (phone) await page.waitForURL((url) => url.pathname.length > 1 && !url.pathname.startsWith("/welcome"))
  else await page.locator("a[href^='/objects/']").first().waitFor({ timeout: 300_000 })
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
  return (await fetch(`${process.env.SCOPE_ADDRESS && !side.old ? process.env.SCOPE_ADDRESS : side.origin}/marketing/intake/v1/submissions`, { method: "POST", body: text, headers: { "content-type": "application/json", [`${side.site.headers}-key`]: side.site.key, [`${side.site.headers}-signature`]: `t=${at},v1=${mark}` } })).status
}

/** What the page says once it says the same twice. */
const look = async (page: Page) => {
  await page.getByRole("region", { name: "Aviseringar" }).getByRole("status").first().waitFor({ state: "hidden", timeout: 15_000 }).catch(() => {})
  const says = async () => timeless(await page.locator("body").ariaSnapshot().catch(() => ""), day.began)
  let was = await says()
  for (const since = Date.now(); Date.now() - since < 20_000; ) {
    await wait(other ? 300 : 1_500)
    const now = await says()
    if (now === was) break
    was = now
  }
  return was
}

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
    if (then) for (const since = Date.now(); screens(then.screen, (it.screen = await look(page)), menu(it.step)).length && Date.now() - since < 8_000; ) await wait(500)
    else it.screen = await look(page)
  }
  const after = await rows()
  it.stored = changes(before, after)
  before = after
  if (then) {
    const differs = { screen: [] as string[], live: [] as string[], stored: stored(then.stored, it.stored, names, day.began) }
    if (!it.stuck && !then.stuck) {
      differs.live = screens(then.screen, it.screen, menu(step))
      // What is right only when the page has been loaded again was not heard of live.
      if (differs.live.length) { await again(page!).catch(() => {}); differs.screen = screens(then.screen, await look(page!), menu(step)) }
    }
    it.differs = differs
  }
  tells(it, then)
}

function tells(it: Done, then?: Done) {
  day.steps.push(it)
  const { screen, live, stored: more } = it.differs ?? { screen: [], live: [], stored: [] }
  console.log(`${it.stuck ? "STUCK    " : screen.length || more.length ? "DIFFERENT" : live.length ? "RELOADED " : "ok       "} ${it.step}  ${then ? `${then.ms} → ` : ""}${it.ms} ms`)
  if (it.stuck) console.log(`    ${it.stuck}`)
  for (const line of (screen.length ? screen : live).slice(0, 12)) console.log(`    ${line.slice(0, 200)}`)
  for (const line of more.slice(0, 12)) console.log(`    stored: ${line.slice(0, 300)}`)
  writeFileSync(`${out}/${kept}`, JSON.stringify(day, null, 1))
}

const holds = (one: Done) => !one.stuck && !one.differs?.screen.length && !one.differs?.live.length && !one.differs?.stored.length

/** What does not hold, by the part that it belongs to, with the old tables that `move` leaves behind so far. */
function open(): string {
  const parts = new Map<string, string[]>(), says = (part: string, what: string, lines: string[], most = 12) => {
    const some = lines.slice(0, most).map((line) => `  - \`${line.replaceAll("`", "'").replace(/shebang\S*/gi, "…").slice(0, 220)}\``)
    parts.set(part, [...(parts.get(part) ?? []), [`- [ ] ${what}`, ...some, ...(lines.length > most ? [`  - and ${lines.length - most} more`] : [])].join("\n")])
  }
  for (const one of day.steps.filter((one) => !holds(one))) {
    const { screen, live, stored } = one.differs ?? { screen: [], live: [], stored: [] }
    says(one.part, `The ${one.step}${!one.stuck && !screen.length && live.length ? ", and it is right only when the page has been loaded again" : ""}`, [...(one.stuck ? [`stuck: ${one.stuck}`] : []), ...(screen.length ? screen : live), ...stored.map((line) => `stored: ${line}`)])
  }
  // Much of what differs on one page does on many, so it is told once, with how many.
  const walked: Done[] = !walks && existsSync(`${out}/walk.json`) ? read(`${out}/walk.json`).steps : []
  for (const part of new Set(walked.map((one) => one.part))) {
    const mine = walked.filter((one) => one.part === part), many = new Map<string, number>()
    for (const one of mine) { if (one.stuck) says(part, one.step, [`stuck: ${one.stuck}`]); for (const line of new Set(one.differs?.screen)) many.set(line, (many.get(line) ?? 0) + 1) }
    const lines = [...many].sort((a, b) => b[1] - a[1]).map(([line, n]) => `${n} × ${line}`)
    if (lines.length) says(part, `${mine.filter((one) => !holds(one)).length} of ${mine.length} pages say something else, such as ${mine.find((one) => !holds(one))!.step}`, lines, 40)
  }
  const moved = `${root}/.blood/start/company/moved`, behind = new Map<string, string[]>()
  if (existsSync(moved)) for (const [, table, part] of readFileSync(moved, "utf8").matchAll(/^the table (\S+): (\S+) lays it, and does not yet$/gm)) behind.set(part, [...(behind.get(part) ?? []), table])
  for (const [part, tables] of behind) says(part, "`move` leaves these old tables behind", [tables.join(", ")])
  const at = Bun.spawnSync(["git", "log", "-1", "--format=%h, %s", "HEAD"], { cwd: root }).stdout.toString().trim()
  return [`# What does not hold yet\n\nWritten by \`day.ts\` at ${at}: ${day.steps.filter(holds).length} of ${day.steps.length} steps hold${walked.length ? `, and ${walked.filter(holds).length} of ${walked.length} pages` : ""}. \`-\` is what the old program has, and \`+\` what is here instead.\n`,
    ...[...parts].sort(([a], [b]) => a.localeCompare(b)).map(([part, all]) => `## ${part}\n\n${all.join("\n")}\n`)].join("\n")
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
      if (then) for (const since = Date.now(); screens(then.screen, (it.screen = await look(page)), menu(it.step)).length && Date.now() - since < 4_000; ) await wait(500)
      else it.screen = await look(page)
      if (then && !then.stuck) it.differs = { screen: screens(then.screen, it.screen, menu(step)), live: [], stored: [] }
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
  await does(`${who} ${what}`, part, who, async () => how({ page: await as(who), as, phone: () => as(`${who} on a phone`), old: !!side.old, visits, world }))
}
await browser.close()
if (args.includes("--list")) writeFileSync(`${import.meta.dir}/open.md`, open())
console.log(`${day.steps.filter(holds).length} of ${day.steps.length} steps hold.`)
