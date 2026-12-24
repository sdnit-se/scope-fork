#!/usr/bin/env bun
// A day's work in the invented company, done in a browser by everybody who works there: what each step says on the screen, what it stores and
// how long it takes, and how that differs from the same day in the old program.
//
//     ./start company anew -- stand/day/day.ts                      all of it
//     ./start company anew -- stand/day/day.ts --only='a contact|a note'     the steps with these words
//
// .look/day gets `day.json` with everything that was seen, and a picture of each page that somebody was stuck on. A step that fails does not
// keep the rest from being done. The record of the old program's day lies beside the company, in COMPANY/day/day.json. It is made once, so the
// clock of Scope and of the browser goes back to when that was. Another place to work in, such as the old program itself, is a file with a
// `Side`: day.ts SIDE.json [--against=OTHER/day.json] [--out=FOLDER].
//
// `open.md` beside this is what did not hold when it was last written, by the part of Scope that it belongs to. `--list` writes it anew.
import { createHmac } from "node:crypto"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import type { Page } from "playwright-core"
import { changes, screens, stored, timeless, type Change, type Rows } from "./compare.ts"
import { again, rest, took, wait, WATCHED } from "./hands.ts"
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
const against = said("against") ?? (file ? undefined : `${company}/day/day.json`), other: Day | undefined = against && read(against)
const side: Side = file ? read(file) : {
  origin: process.env.SCREENS!, database: process.env.SCOPE_DATABASE_URL, site: { headers: "x-scope", key: "website", secret: "start-website", form: read(`${company}/site.json`).form },
  people: ["seller", "colleague", "recruiter", "marketer", "admin"].map((who) => ({ who, session: `start-${who}` })),
}

if (!process.env.IN_DAY) {
  await Bun.$`bun install --silent --frozen-lockfile`.cwd(import.meta.dir)
  const clock = process.env.FAKETIME_TIMESTAMP_FILE, env = ["IN_DAY=1", "FAKETIME_TIMESTAMP_FILE="]
  if (other && clock) {
    // Scope reads its clock from a file, and Chromium's processes may read none.
    const back = `-${Math.floor((Date.now() - other.began) / 1000)}`
    writeFileSync(clock, back)
    await wait(1_500)
    env.push(`LD_PRELOAD=${root}/.blood/start/faketime.so`, `FAKETIME=${back}`)
  }
  // Chromium drops what it is loading whenever a network comes or goes, as with each container that somebody starts. So where there is
  // `pasta` it gets a network of its own, with only these ports in it.
  const ports = [...new Set([...`${JSON.stringify(side)} ${process.env.SCOPE_ADDRESS}`.matchAll(/(?:localhost|127\.0\.0\.1):(\d+)/g)].map((one) => one[1]))]
  const child = Bun.spawn([...(Bun.which("pasta") ? ["pasta", "--config-net", "--quiet", "-4", "-T", ports.join(","), "--"] : []), "env", ...env, process.execPath, ...process.argv.slice(1)], { stdio: ["ignore", "inherit", "inherit"] })
  await child.exited
  if (clock) writeFileSync(clock, "+0")
  process.exit(child.exitCode ?? 1)
}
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
  context.setDefaultTimeout(30_000)
  await context.addInitScript(WATCHED)
  // The old front end asks other companies for logos. Nothing in this world is theirs to know.
  await context.route((url) => url.protocol.startsWith("http") && url.origin !== side.origin, (route) => route.abort())
  if (person.session) await context.addCookies([{ name: "scope", value: person.session, url: side.origin }])
  const page = await context.newPage(), since = performance.now()
  pages.set(who, page)
  await page.goto("/")
  if (person.password) {
    await page.getByPlaceholder("E-post").fill(person.email!)
    await page.keyboard.press("Enter")
    await page.locator("input[type=password]").fill(person.password)
    await page.keyboard.press("Enter")
  }
  if (phone) await page.waitForURL((url) => url.pathname.length > 1 && !url.pathname.startsWith("/welcome"))
  else await page.getByRole("link", { name: "Nyheter" }).waitFor()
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

const look = async (page: Page) => {
  await page.getByRole("region", { name: "Aviseringar" }).getByRole("status").first().waitFor({ state: "hidden", timeout: 15_000 }).catch(() => {})
  return timeless(await page.locator("body").ariaSnapshot().catch(() => ""), day.began)
}

let before = await rows()

async function does(step: string, part: string, who: Who, how: () => Promise<Page | void>) {
  const it: Done = { step, part, screen: "", stored: [], ms: 0 }, then = other?.steps.find((one) => one.step === step), since = performance.now()
  for (const page of pages.values()) took.set(page, 0)
  const page = (await how().catch((e) => { it.stuck = String(e.message).split("\n").slice(0, 3).join(" ").trim() })) ?? pages.get(who)
  if (it.stuck) await page?.screenshot({ path: `${out}/${day.steps.length + 1}.png` }).catch(() => {})
  if (page && !it.stuck) {
    it.ms = Math.round(took.get(page) ?? performance.now() - since)
    // Some of what a page says is worked out after the work itself.
    if (then) for (const since = Date.now(); screens(then.screen, (it.screen = await look(page))).length && Date.now() - since < 8_000; ) await wait(500)
    else { await wait(3_000); it.screen = await look(page) }
  }
  const after = await rows()
  it.stored = changes(before, after)
  before = after
  if (then) {
    const differs = { screen: [] as string[], live: [] as string[], stored: stored(then.stored, it.stored, names, day.began) }
    if (!it.stuck && !then.stuck) {
      differs.live = screens(then.screen, it.screen)
      // What is right only when the page has been loaded again was not heard of live.
      if (differs.live.length) { await again(page!); differs.screen = screens(then.screen, await look(page!)) }
    }
    it.differs = differs
  }
  day.steps.push(it)
  const { screen, live, stored: kept } = it.differs ?? { screen: [], live: [], stored: [] }
  console.log(`${it.stuck ? "STUCK    " : screen.length || kept.length ? "DIFFERENT" : live.length ? "RELOADED " : "ok       "} ${step}  ${then ? `${then.ms} → ` : ""}${it.ms} ms`)
  if (it.stuck) console.log(`    ${it.stuck}`)
  for (const line of (screen.length ? screen : live).slice(0, 12)) console.log(`    ${line.slice(0, 200)}`)
  for (const line of kept.slice(0, 12)) console.log(`    stored: ${line.slice(0, 300)}`)
  writeFileSync(`${out}/day.json`, JSON.stringify(day, null, 1))
}

const holds = (one: Done) => !one.stuck && !one.differs?.screen.length && !one.differs?.live.length && !one.differs?.stored.length

/** What does not hold, by the part that it belongs to. */
function open(): string {
  const parts = new Map<string, Done[]>(), at = Bun.spawnSync(["git", "log", "-1", "--format=%h, %s", "origin/main"], { cwd: root }).stdout.toString().trim()
  for (const one of day.steps.filter((one) => !holds(one))) parts.set(one.part, [...(parts.get(one.part) ?? []), one])
  const lines = (all: string[]) => all.slice(0, 8).map((line) => `  - \`${line.replaceAll("`", "'").replace(/shebang\S*/gi, "…").slice(0, 220)}\``).concat(all.length > 8 ? [`  - and ${all.length - 8} more`] : [])
  return [`# What does not hold yet\n\nWritten by \`day.ts\` on the main of ${at}: ${day.steps.filter(holds).length} of ${day.steps.length} steps hold. \`-\` is what the old program has, and \`+\` what is here instead.\n`,
    ...[...parts].sort(([a], [b]) => a.localeCompare(b)).map(([part, all]) => `## ${part}\n\n${all.map((one) => [`- [ ] The ${one.step}`,
      ...(one.stuck ? lines([`stuck: ${one.stuck}`]) : []), ...lines(one.differs?.screen ?? []), ...(!one.differs?.screen.length && one.differs?.live.length ? ["  - It is right only when the page has been loaded again.", ...lines(one.differs.live)] : []),
      ...lines((one.differs?.stored ?? []).map((line) => `stored: ${line}`))].join("\n")).join("\n")}\n`)].join("\n")
}

const met = new Set<Who>()
for (const [who, what, part, how] of steps) {
  if (only && !new RegExp(only).test(`${who} ${what}`)) continue
  if (!met.has(who)) { met.add(who); await does(`${who} signs in`, "front-start", who, () => as(who)) }
  await does(`${who} ${what}`, part, who, async () => how({ page: await as(who), as, phone: () => as(`${who} on a phone`), old: !!side.old, visits }))
}
await browser.close()
if (args.includes("--list")) writeFileSync(`${import.meta.dir}/open.md`, open())
console.log(`${day.steps.filter(holds).length} of ${day.steps.length} steps hold.`)
