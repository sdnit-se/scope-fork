#!/usr/bin/env bun
// Presses everything that can be pressed, on every page that somebody comes to, as each role and on a phone too, and writes something ordinary
// into whatever takes text. It says what broke, what was refused without a word, what did nothing, and what stands there in English.
//
//     ./start company anew -- stand/day/press.ts --as=seller --wide=390 --only=/objects/people
//     ./start company anew -- stand/day/press.ts --as=admin --seed=7     another order, and other choices
//     ./start company anew -- stand/day/press.ts --as=seller --browser=webkit     in Safari, or `firefox`: see front/browser.ts
//     ./start company anew -- stand/day/press.ts --grown                 in a company that has been arranged over the years: see arranged.ts
//     ./start company anew -- stand/day/press.ts                         everybody, everywhere, which takes some hours
//
// What has been pressed once on a kind of page is not pressed there again, nor what has been pressed on two others, and of what stands in every
// row only the first two. --most=N is how often it presses on each page (60), and --at-once=N how many browsers there are (3). --tells says each
// press, with what it stored. .look/press gets a picture of each fault.
//
// It says too much rather than too little, so each line is to be looked at: a refusal that the page tells in its own words is right.
import { mkdirSync, readdirSync, readFileSync, existsSync } from "node:fs"
import type { Page } from "playwright-core"
import { launch, phone as phones, settle } from "../../front/browser.ts"
import { apart } from "./apart.ts"
import { grow } from "./arranged.ts"
import { wait } from "./hands.ts"

const args = process.argv.slice(2), said = (name: string, usual = "") => args.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3) ?? usual
const root = `${import.meta.dir}/../..`, out = `${root}/.look/press`, origin = process.env.SCREENS!, tells = args.includes("--tells")
const [seed, most, only] = [Number(said("seed", "1")), Number(said("most", "60")), new RegExp(said("only", "."))]

if (!process.env.IN_PRESS) {
  await Bun.$`bun install --silent --frozen-lockfile`.cwd(import.meta.dir)
  process.exit(await apart(`${origin} ${process.env.SCOPE_DATABASE_URL}`, { IN_PRESS: "yes" }))
}
mkdirSync(out, { recursive: true })
const sql = new Bun.SQL(process.env.SCOPE_DATABASE_URL!, { max: 4 })

/** Everybody by the beginning of their address, with the role they hold. */
const ROLES: Record<string, string | undefined> = { admin: "admin", seller: "seller", recruiter: "recruiter", marketer: "owner", newcomer: "newcomer", waiting: undefined }

/** Has everybody work here with the role that they had at first. Whoever presses on the pages for colleagues lets some go, and gives others roles. */
async function as_at_first() {
  await sql.begin(async (tx) => {
    await tx`SELECT set_config('scope.who', '{"via":"press"}', true)`
    await tx`UPDATE member SET left_at = NULL, trashed_at = NULL WHERE split_part(email, '@', 1) IN ${sql(Object.keys(ROLES))} AND (left_at IS NOT NULL OR trashed_at IS NOT NULL)`
    await tx`DELETE FROM second WHERE member IN (SELECT id FROM member WHERE split_part(email, '@', 1) IN ${sql(Object.keys(ROLES))})`
    for (const [who, role] of Object.entries(ROLES)) {
      await tx`UPDATE holds SET trashed_at = now() WHERE member IN (SELECT id FROM member WHERE split_part(email, '@', 1) = ${who}) AND trashed_at IS NULL AND role IS DISTINCT FROM ${role ?? null}`
      if (role) await tx`INSERT INTO holds (id, member, role) SELECT gen_random_uuid(), id, ${role} FROM member m WHERE split_part(email, '@', 1) = ${who} AND NOT EXISTS (SELECT FROM holds WHERE member = m.id AND role = ${role} AND trashed_at IS NULL)`
    }
  })
}

/** Has somebody work here and gives them a new session. */
async function lets_in(who: string): Promise<string> {
  const email = `${who}@scope.example.test`, pass = `press-${who}-${crypto.randomUUID()}`
  await sql.begin(async (tx) => {
    await tx`SELECT set_config('scope.who', '{"via":"press"}', true)`
    await tx`INSERT INTO member (id, given, email, zone) SELECT gen_random_uuid(), initcap(${who}), ${email}, 'Europe/Stockholm' WHERE NOT EXISTS (SELECT FROM member WHERE email = ${email})`
    await tx`INSERT INTO pass (id, hash, member) SELECT gen_random_uuid(), encode(sha256(convert_to(${pass}, 'UTF8')), 'hex'), id FROM member WHERE email = ${email}`
  })
  await as_at_first()
  return pass
}

/** The words of the screens, by which a text that nobody has translated is known. Each area has a file of its own. */
const said_in = (path: string) => (existsSync(`${root}/${path}`) ? Object.entries<string>(JSON.parse(readFileSync(`${root}/${path}`, "utf8"))) : [])
const words = ["front/src/sv.json", "front/src/areas/designer/words.json", ...readdirSync(`${root}/front/src/areas`).map((one) => `front/src/areas/${one}/sv.json`)].flatMap(said_in)
const [english, swedish] = [new Set(words.flatMap(([text, own]) => (own === text ? [] : [text]))), new Set(words.map(([, own]) => own))]
const ENGLISH = /\b(the|and|your|you|with|this|that|from|not|cannot|has|have|was|were|will|are|is|of|by|no|new|add|edit|delete|save|cancel|select|search|loading|error|failed|unknown|untitled|empty)\b/i

/** Runs in every page: finds what can be pressed, and knows whether anything has changed since it was asked to look. */
const IN_PAGE = () => {
  let [large, small, last] = [0, 0, performance.now()]
  new MutationObserver((all) => {
    for (const one of all) if (one.type !== "attributes" || !/^(class|style|data-(hover|focus).*|tabindex)$/.test(one.attributeName!)) large++; else small++
    last = performance.now()
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true })
  const PRESSED = 'button,a[href],input,textarea,select,summary,[role=button],[role^=menuitem],[role=option],[role=tab],[role=checkbox],[role=switch],[role=radio],[role=combobox],[role=link],[role=textbox],[contenteditable=true]'
  const words = (one: Element) => (one.getAttribute("aria-label") || [...((one as HTMLInputElement).labels ?? [])].map((l) => l.innerText).join(" ") || one.getAttribute("placeholder") || (one as HTMLElement).innerText || one.getAttribute("title") || (one.querySelector("[aria-label],[title],img[alt]")?.getAttribute("aria-label")) || one.querySelector("svg")?.getAttribute("class") || "").replace(/\s+/g, " ").trim().slice(0, 60)
  const over = '[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[data-floating-ui-portal]'
  const it = window as any
  it.found = []
  it.marks = () => { [large, small] = [0, 0]; it.focused = document.activeElement; it.top = scrollY; it.at = location.href }
  it.since = () => ({ large, small, focus: it.focused !== document.activeElement, quiet: performance.now() - last })
  it.gather = () => {
    const all = new Set<Element>(document.querySelectorAll(PRESSED))
    // Much that can be pressed says so only by the hand that the mouse becomes over it.
    for (const one of document.querySelectorAll("#root *, body > div *")) if (one instanceof HTMLElement && getComputedStyle(one).cursor === "pointer" && (!one.parentElement || getComputedStyle(one.parentElement).cursor !== "pointer") && !one.closest(PRESSED)) all.add(one)
    it.found = []
    return [...all].flatMap((one) => {
      const box = one.getBoundingClientRect(), looks = getComputedStyle(one), input = one as HTMLInputElement
      if (box.width < 3 || box.height < 3 || looks.visibility === "hidden" || looks.pointerEvents === "none" || one.matches(":disabled") || one.getAttribute("aria-disabled") === "true" || one.closest("[inert]") || /^(mailto|tel|https?):/.test(one.getAttribute("href") ?? "") || (one.children.length === 1 && one.querySelector('a[href^="mailto"],a[href^="tel"],a[href^="http"]'))) return []
      const role = one.getAttribute("role") ?? "", tag = one.tagName.toLowerCase(), name = words(one)
      const row = one.closest("tr,[role=row],li,[role=listitem],article,[data-row],[id^=record-table-row]") ?? one.closest('a[href^="/object/"]')
      const many = !!row && !one.closest("[role=menu],[role=listbox],nav") && (row.parentElement?.children.length ?? 0) > 4
      const holder = one.closest(over), place = holder ? `over ${holder.getAttribute("role") ?? ""} ${holder.getAttribute("aria-label") ?? ""}` : one.closest("nav,[data-click-outside-id*=navigation]") ? "menu" : ""
      const kind = `${place}|${tag}|${role}|${input.type ?? ""}|${String(one.className?.toString?.() ?? "").slice(0, 80)}`
      const key = many ? `${kind}|${row === one ? "" : [...row.querySelectorAll("*")].indexOf(one)}` : `${kind}|${name.replace(/\d+/g, "0")}`
      it.found.push(one)
      return [{ n: it.found.length - 1, key, kind, many, name, tag, role, type: input.type ?? "", href: one.getAttribute("href") ?? "", over: !!holder, place, text: (/^(input|textarea)$/.test(tag) && !/^(checkbox|radio|file|button|submit|range|color)$/.test(input.type)) || (one as HTMLElement).isContentEditable, still: one.matches('[aria-selected=true],[aria-current],[aria-pressed=true],[data-state=active]') || (tag === "a" && (one as HTMLAnchorElement).href === location.href) || (input.type === "radio" && input.checked) }]
    })
  }
  /** Where to press it, or nothing if something else lies over it there. */
  it.where = (n: number) => {
    const one = it.found[n] as HTMLElement
    if (!one?.isConnected) return
    one.scrollIntoView({ block: "center", inline: "center", behavior: "instant" as ScrollBehavior })
    const box = one.getClientRects()[0] ?? one.getBoundingClientRect()
    for (const [x, y] of [[box.x + box.width / 2, box.y + box.height / 2], [box.x + Math.min(12, box.width / 4), box.y + Math.min(10, box.height / 2)]]) {
      const there = document.elementFromPoint(x, y)
      if (there && (one.contains(there) || there.contains(one) || [...((one as HTMLInputElement).labels ?? [])].some((l) => l.contains(there)))) return { x, y }
    }
  }
  it.texts = () => {
    const all = new Set<string>(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let one = walk.nextNode(); one; one = walk.nextNode()) if (!one.parentElement?.closest("script,style,[contenteditable]")) all.add(one.nodeValue!.trim())
    for (const one of document.querySelectorAll("[aria-label],[placeholder],[title],[alt]")) for (const by of ["aria-label", "placeholder", "title", "alt"]) all.add(one.getAttribute(by)?.trim() ?? "")
    return [...all].filter((one) => /\p{L}{2}/u.test(one))
  }
  it.told = () => [...document.querySelectorAll("[role=alert],[role=status],[role=region][aria-label=Aviseringar],section[aria-label=Aviseringar]")].map((one) => (one as HTMLElement).innerText.trim()).filter(Boolean).join(" / ")
}

type One = { n: number; key: string; kind: string; many: boolean; name: string; tag: string; role: string; type: string; href: string; over: boolean; place: string; text: boolean; still: boolean }
/** An address without what differs from record to record, and from kind to kind in Settings. */
const bare = (path: string) => path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id").replace(/^(\/settings\/objects)\/(?!new\b)[^/#?]+(\/(?!new-field)[^/#?]+)?/, (_, at, field) => `${at}/:kind${field ? "/:field" : ""}`), pattern = (url: string) => bare(new URL(url, origin).pathname)
const BROKEN = /Tyvärr, något gick fel|Något gick fel när den här sidan/
const faults = new Map<string, { line: string; many: number; whose: Set<string> }>(), texts = new Map<string, string>()

/** Something ordinary for a field. */
function ordinary(one: One, n: number) {
  const name = one.name.toLowerCase()
  if (one.type === "email" || /e-post|mejl|adress till/.test(name)) return `nora.nykund${n}@stenvik.example.test`
  if (one.type === "tel" || /telefon|mobil/.test(name)) return "070-123 45 67"
  if (one.type === "url" || /länk|webb|domän|linkedin/.test(name)) return "https://stenvik.example.test"
  if (one.type === "date") return "2027-01-15"
  if (one.type === "time") return "09:30"
  if (one.type === "datetime-local") return "2027-01-15T09:30"
  if (one.type === "number" || /belopp|antal|procent|pris/.test(name)) return "1250"
  if (/datum|dag\b/.test(name)) return "2027-01-15"
  return `Ordet ${n} från gg`
}

async function hunt(who: string, wide: number) {
  // The same seed gives the same choices, as long as the pages say the same.
  let state = seed * 7919 + wide + who.length; const chance = () => ((state = (state * 48271) % 2147483647) / 2147483647)
  const browser = await launch(said("browser")), phone = wide < 500
  const context = await browser.newContext({ baseURL: origin, locale: "sv-SE", timezoneId: "Europe/Stockholm", ...(phone && phones(browser)), viewport: { width: wide, height: phone ? 844 : 900 } })
  context.setDefaultTimeout(10_000)
  await context.route((url) => url.protocol.startsWith("http") && !["localhost", "127.0.0.1"].includes(url.hostname), (route) => route.abort())
  await settle(context)
  await context.addInitScript(IN_PAGE)
  const page = await context.newPage(), open = new Map<object, number>(), trail: string[] = []
  let events: string[] = [], refused: { line: string; sentence: string }[] = [], asked = 0, wrote = 0, presses = 0, here = ""
  const fault = async (what: string, detail: string) => {
    const key = `${what}: ${/^(NOTHING|ONLY LOOKS|SECOND PRESS)$/.test(what) ? `${bare(here)} ${detail.replace(/ ".*" /, " ")}` : bare(detail).replace(/\d+/g, "0").slice(0, 300)}`, met = faults.get(key)
    if (met) return void (met.many++, met.whose.add(`${who} ${wide}`))
    const picture = `${who}-${wide}-${faults.size}.png`, line = `${what}  ${who} ${wide} at ${here}: ${detail.slice(0, 700)}\n    after: ${trail.slice(-7).join(" > ")}\n    ${picture}`
    faults.set(key, { line, many: 1, whose: new Set([`${who} ${wide}`]) })
    console.log(line)
    await page.screenshot({ path: `${out}/${picture}`, timeout: 5_000 }).catch(() => {})
  }
  page.on("pageerror", (e) => events.push(`error: ${e.message} ${e.stack?.split("\n")[1] ?? ""}`))
  page.on("console", (one) => { if (one.type() === "error" && !/Failed to load resource|websocket|"interactive-widget"|'unsafe-eval'/i.test(one.text())) events.push(`console: ${one.text().slice(0, 500)}`) })
  page.on("request", (one) => { if (!one.url().endsWith("/live")) { open.set(one, performance.now()); asked++ } })
  for (const over of ["requestfinished", "requestfailed"] as const) page.on(over, (one) => open.delete(one))
  page.on("response", async (one) => {
    if (one.status() < 400) return
    const body = await one.text().catch(() => "")
    if (one.status() === 401) return // It is told by the page where one signs in, which is looked for after each press.
    // Where a screen asks for more than it needs, it goes on without. Nobody pressed anything for that.
    if (/"do":"alike"/.test(one.request().postData() ?? "") || /There is no kind of record called/.test(body) && /"do":"find"/.test(one.request().postData() ?? "")) return
    const sentence = /"sentence":"((?:[^"\\]|\\.)*)"/.exec(body)?.[1] ?? ""
    refused.push({ line: `${one.status()} ${bare(one.url().replace(origin, ""))} ${bare(one.request().postData()?.slice(0, 300) ?? "")} => ${body.slice(0, 200)}`, sentence })
  })
  let other = 0
  page.on("download", (one) => { other++; void one.cancel().catch(() => {}) })
  page.on("dialog", (one) => { other++; trail.push(`(asked: ${one.message().slice(0, 60)})`); void one.accept().catch(() => {}) })
  context.on("page", (one) => { if (one !== page) { other++; void one.close().catch(() => {}) } })
  page.on("filechooser", (one) => { other++; void one.setFiles({ name: "kontakter.csv", mimeType: "text/csv", buffer: Buffer.from("Förnamn,Efternamn,E-post,Befattning\nDisa,Inläst,disa@inlast.example.test,Inköpare\n") }).catch(() => {}) })

  const look = <T,>(how: string, ...given: unknown[]): Promise<T | undefined> => page.evaluate(([how, given]) => (window as any)[how as string]?.(...(given as unknown[])), [how, given] as const).catch(() => undefined) as Promise<T | undefined>
  /** Until nothing moves and nothing is on its way. Says whether that came. */
  const rests = async (most = 10_000) => {
    for (const from = performance.now(); performance.now() - from < most; await wait(40)) {
      const now = await look<{ quiet: number }>("since")
      if (now && now.quiet > 160 && ![...open.values()].some((at) => performance.now() - at < 9_000)) return true
    }
    return false
  }
  const enters = async () => { await page.goto(`${process.env.CONTROL}/in?pass=${await lets_in(who)}&to=${encodeURIComponent(origin)}`, { waitUntil: "commit" }); await page.waitForFunction(() => document.querySelector("#root")?.textContent, undefined, { timeout: 30_000 }).catch(() => {}); await rests() }
  const out_of_it = async () => (await page.getByRole("button", { name: /Google/ }).count().catch(() => 0)) > 0 || !page.url().startsWith(origin)
  const go = async (to: string) => {
    events = []; refused = []
    await page.goto(to, { waitUntil: "commit" }).catch(() => page.goto(to, { waitUntil: "commit" })).catch((e) => fault("UNREACHED", String(e.message)))
    await page.waitForFunction(() => document.querySelector("#root")?.textContent, undefined, { timeout: 30_000 }).catch(() => {})
    await rests()
    if (await out_of_it()) { await enters(); await page.goto(to, { waitUntil: "commit" }).catch(() => {}); await rests() }
  }
  const [{ n: from }] = await sql`SELECT coalesce(max(n), 0) AS n FROM change`; let line = Number(from)
  const [{ id: me } = { id: "" }] = (await lets_in(who), await sql`SELECT id FROM member WHERE email = ${`${who}@scope.example.test`}`)
  const stored = async () => {
    const all = await sql`SELECT n, kind, rule, was, now FROM change WHERE n > ${line} AND by = ${me} ORDER BY n`
    if (all.length) line = Number(all.at(-1).n)
    return all.filter((one: any) => !["pass", "measured"].includes(one.kind)).map((one: any) => `${one.kind}${one.rule ? ` by ${one.rule}` : ""} ${one.was ? "" : "new "}${JSON.stringify(one.now).slice(0, 160)}`) as string[]
  }
  /** What there is to say about the page after something was done. */
  const judge = async (did: string, had = "") => {
    const reads = await page.evaluate(() => document.body?.innerText ?? "").catch(() => ""), now = (await look<string>("told")) ?? "", told = now.split(/[\n/]+/).map((one) => one.trim()).filter((one) => one && !had.includes(one)).join(" / ")
    if (BROKEN.test(reads)) { await fault("BROKEN", `${did}: ${events.join(" | ")}`); events = []; refused = []; await go(here); return }
    for (const one of new Set(events)) await fault("CONSOLE", one)
    for (const one of refused) await fault(told ? "REFUSED" : one.sentence && reads.includes(one.sentence) ? "REFUSED" : "UNTOLD", `${one.line}${told ? `   told: ${told.slice(0, 160)}` : ""}`)
    if (/\b(undefined|NaN|\[object Object\]|Invalid Date)\b/.test(reads)) await fault("NONSENSE", /.{0,40}\b(undefined|NaN|\[object Object\]|Invalid Date)\b.{0,40}/.exec(reads)![0])
    for (const one of (await look<string[]>("texts")) ?? []) if (!texts.has(one)) texts.set(one, `${who} at ${here}`)
    events = []; refused = []
  }

  await enters()
  if (await out_of_it()) return void (await fault("OUT", "cannot get in"), await browser.close())
  // Where to go: the kinds that the menus lead to, one record of each kind, the pages that take a kind or a record, and every link on the way.
  const kinds = (await sql`SELECT name FROM kind ORDER BY name`).map((one: any) => one.name as string), queue: string[] = ["/"]
  const many = (kind: string) => (kind === "company" ? "companies" : kind === "person" ? "people" : /[^aeiou]y$/.test(kind) ? kind.replace(/y$/, "ies") : /(s|x|ch)$/.test(kind) ? `${kind}es` : `${kind}s`)
  for (const kind of ["company", "person", "deal", "task", "note", "application", "opening", "list", "form", "dashboard", "assignment", "month", "mailing", "thread", "consent", "submission"]) {
    queue.push(`/objects/${many(kind)}`)
    if (kinds.includes(kind)) for (const { id } of await sql.unsafe(`SELECT id FROM "${kind}" WHERE trashed_at IS NULL ORDER BY id DESC LIMIT 1 OFFSET 2`)) queue.push(`/object/${kind}/${id}`)
  }
  const [a] = await sql`SELECT (SELECT id FROM person WHERE trashed_at IS NULL ORDER BY id DESC LIMIT 1) AS person, (SELECT id FROM application WHERE trashed_at IS NULL ORDER BY id DESC LIMIT 1) AS application, (SELECT id FROM list LIMIT 1) AS list, (SELECT id FROM company ORDER BY id LIMIT 1 OFFSET 9) AS company`
  queue.push("/inbox", "/forms", "/mailbox", "/shebang/news", "/shebang/mail", "/shebang/mail/new", "/access", "/recruitment/moves", `/recruitment/notes/${a.application}`, `/recruitment/case/${a.application}`, `/recruitment/answers/${a.application}`, `/new-deal/${a.person}`, "/doubles/person", "/doubles/company", "/import/person", "/import/company", "/import/deal", `/all-about/${a.person}`, `/mail/write/${a.person}`, `/mail/log/${a.company}`, `/forms/of/${a.person}`, `/audience/consent/${a.person}`, `/audience/stop/${a.person}`, `/audience/members/${a.list}`, `/audience/source/${a.list}`, "/audience/add",
    ...["profile", "experience", "app-preferences", "mail-sorting", "trash", "everything", "kleer", "members", "members#roles", `members/${me}`, "members/roles/seller", "general", "objects", "objects/new", "objects/companies", "objects/people", "objects/companies/new-field/select", "objects/companies/new-field/configure?fieldType=SELECT", "objects/companies/name", "mailings", "operations", "set-up", "layout", "communications", "developers", "developers#keys"].map((one) => `/settings/${one}`), "/not/there")
  const seen = new Map<string, number>(), done = new Map<string, number>(), groups = new Map<string, number>(), everywhere = new Map<string, number>()
  const adds = (to: string) => { const at = bare(to.split("?")[0]); if (/^\/(?!\/)/.test(to) && !/^\/(auth|file|files|logout|version)/.test(to) && !seen.has(at) && queue.length < 400 && !queue.some((one) => bare(one.split("?")[0]) === at)) queue.push(to) }

  while (queue.length) {
    const to = queue.shift()!, at = bare(to.split("?")[0])
    if (seen.has(at)) continue
    seen.set(at, 1)
    if (!only.test(to)) continue
    here = to; trail.length = 0; trail.push(`[${to}]`)
    await as_at_first()
    await go(to)
    await judge("opened")
    // For a page that sends somebody on, what they come to is what there is.
    const home = pattern(page.url())
    let tired = 0, stale: string[] = [], shut = 0
    for (let n = 0; n < most && tired < 2; n++) {
      const all = (await look<One[]>("gather")) ?? []
      for (const one of all) if (one.href) adds(one.href)
      const pressed = (one: One) => done.get(one.place === "menu" ? one.key : `${home} ${one.key}`) ?? 0
      // The menu is the same everywhere, so it is pressed from two pages.
      const left = all.filter((one) => (one.place !== "menu" || to === "/" || to === "/settings/profile") && pressed(one) < (one.many ? 2 : 1) && (everywhere.get(one.key) ?? 0) < 2 && (groups.get(`${home} ${one.kind}`) ?? 0) < 40)
      const upper = left.filter((one) => one.over), fresh = left.filter((one) => !stale.includes(one.key)), from = upper.length ? upper : fresh.length ? fresh : left
      stale = all.map((one) => one.key)
      if (!left.length || (all.some((one) => one.over) && !upper.length && shut < 3)) {
        if (all.some((one) => one.over) && shut < 3) { shut++; trail.push("Escape"); await page.keyboard.press("Escape").catch(() => {}); await rests(); continue }
        if (all.some((one) => one.over)) await fault("SHUT IN", `Escape does not close ${all.find((one) => one.over)!.place}`)
        shut = 0; tired++
        if (tired < 2) await go(to)
        continue
      }
      shut = 0
      const one = from[Math.floor(chance() * Math.min(from.length, seed === 1 ? 1 : from.length))]
      const key = one.place === "menu" ? one.key : `${home} ${one.key}`
      done.set(key, (done.get(key) ?? 0) + 1); everywhere.set(one.key, (everywhere.get(one.key) ?? 0) + 1); groups.set(`${home} ${one.kind}`, (groups.get(`${home} ${one.kind}`) ?? 0) + 1)
      // What still slides or unfolds is pressed when it has come to where it stays.
      let where = await look<{ x: number; y: number }>("where", one.n)
      for (let n = 0; where && n < 20; n++) { await wait(50); const now = await look<{ x: number; y: number }>("where", one.n); if (now && now.x === where.x && now.y === where.y) break; where = now }
      if (!where) continue
      const called = `${one.role || one.tag} "${one.name}"`, before = page.url()
      presses++; trail.push(called)
      await page.mouse.move(where.x, where.y).catch(() => {})
      await wait(60)
      const had = (await look<string>("told")) ?? ""
      await look("marks"); [asked, other] = [0, 0]
      let typed = ""
      if (one.type === "file") await page.locator("input[type=file]").first().setInputFiles({ name: "Avtal.txt", mimeType: "text/plain", buffer: Buffer.from("Ett påhittat avtal.") }).catch(() => {})
      else if (one.tag === "select") await page.evaluate(([n, r]) => { const it = (window as any).found[n] as HTMLSelectElement, some = [...it.options].filter((o) => !o.disabled && !o.selected); (window as any).choice = some[Math.floor(r * some.length)]?.value }, [one.n, chance()] as const).then(async () => { const handle = await page.evaluateHandle((n) => (window as any).found[n], one.n), value = await page.evaluate(() => (window as any).choice); if (value !== undefined) await handle.asElement()!.selectOption(value) }).catch(() => {})
      else if (phone) await page.touchscreen.tap(where.x, where.y).catch(() => {})
      else await page.mouse.click(where.x, where.y).catch(() => {})
      if (one.text) {
        await wait(80)
        const takes = await page.evaluate(() => { const on = document.activeElement as HTMLInputElement | null; return !!on && (on.matches("input,textarea") || on.isContentEditable) }).catch(() => false)
        if (takes) {
          typed = ordinary(one, ++wrote)
          if (one.type === "date" || one.type === "datetime-local" || one.type === "time") await page.evaluate(() => (document.activeElement as HTMLInputElement).showPicker).catch(() => {}), await page.locator(":focus").fill(typed).catch(() => {})
          else { await page.keyboard.press("Control+A"); await page.keyboard.type(typed) }
          await wait(60)
          const now = await page.evaluate(() => { const on = document.activeElement as HTMLInputElement | null; return on?.value ?? on?.innerText ?? "" }).catch(() => typed)
          if (now.replace(/\s/g, "") !== typed.replace(/\s/g, "")) await fault("TYPED", `${called} was given "${typed}" and has "${now.slice(0, 80)}"`)
          const ends = chance() < 0.55 ? "Enter" : chance() < 0.8 ? "Tab" : ""
          trail.push(`type "${typed}" ${ends}`)
          if (ends) await page.keyboard.press(ends)
        } else await fault("NO TYPING", `${called} takes no text when it is pressed`)
      }
      let still = await rests(), since = await look<{ large: number; small: number; focus: boolean }>("since"), again = false
      const nothing = () => !!since && !typed && !since.large && !asked && !other && page.url() === before && !one.still && !(one.text && since.focus)
      if (nothing()) {
        // A file or a new window comes a little later. What a second press does and the first did not is a fault too.
        await wait(500)
        if (nothing() && await look("where", one.n)) { again = true; await (phone ? page.touchscreen.tap(where.x, where.y) : page.mouse.click(where.x, where.y)).catch(() => {}); still = await rests(); since = await look("since") }
      }
      const wrote_down = await stored()
      if (tells) console.log(`${who} ${wide} ${here}: ${called}${typed ? ` <- ${typed}` : ""}${page.url() !== before ? ` -> ${bare(page.url().replace(origin, ""))}` : ""}${wrote_down.length ? `\n      ${wrote_down.join("\n      ")}` : ""}`)
      if (!still) await fault("NEVER RESTS", called)
      if (again) await fault(!nothing() ? "SECOND PRESS" : since!.small ? "ONLY LOOKS" : "NOTHING", `${called} ${one.kind}`)
      await judge(called, had)
      if (await out_of_it()) { trail.push("(out)"); await enters(); await go(to); stale = []; continue }
      if (pattern(page.url()) !== home) {
        adds(page.url().replace(origin, ""))
        await page.goBack({ waitUntil: "commit" }).catch(() => {})
        await rests()
        await judge("went back")
        if (pattern(page.url()) !== home) await go(to)
      }
    }
  }
  console.log(`${new Date().toISOString().slice(11, 19)} ${who} ${wide}: ${presses} presses on ${seen.size} pages, ${wrote} times something written`)
  await browser.close()
}

if (args.includes("--grown")) await grow()
const whose = said("as") ? said("as").split(",") : Object.keys(ROLES), widths = said("wide", "1400,390").split(",").map(Number)
const rounds = widths.flatMap((wide) => whose.map((who) => [who, wide] as const))
// Three at once, but never the same person twice, since what one of them puts away the other would miss.
await Promise.all([...Array(Number(said("at-once", "3"))).keys()].map(async (n) => { await wait(n * 500); for (let next = rounds.shift(); next; next = rounds.shift()) await hunt(...next).catch((e) => console.log(`${next}: ${e.stack}`)) }))
const foreign = [...texts].filter(([one]) => english.has(one) && !swedish.has(one)), maybe = [...texts].filter(([one]) => !english.has(one) && !swedish.has(one) && ENGLISH.test(one))
console.log(`\n${faults.size} kinds of fault:`)
for (const { line, many, whose } of faults.values()) console.log(`${many} × ${line.split("\n")[0]}   [${[...whose].join(", ")}]`)
console.log(`\nEnglish, where there is a Swedish word:\n${foreign.map(([one, at]) => `  ${one}   (${at})`).join("\n")}\n\nPerhaps English:\n${maybe.map(([one, at]) => `  ${one.slice(0, 160)}   (${at})`).join("\n")}`)
await sql.close()
process.exit(faults.size || foreign.length ? 1 : 0)
