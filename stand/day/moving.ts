#!/usr/bin/env bun
// Somebody types down a column, presses rows and drags cards while others make, change and throw away records above and among them, on a quick
// line and on one with 300 ms an answer. The page writes down which record stood under the cursor at the first letter, below it at Enter, and
// under the pointer a quarter of a second before a press. The log of changes is held against that: each text went to that record or to nobody.
//
//     ./start company anew -- stand/day/moving.ts                        each way twice on each line, some four minutes. It ends with 1 when one fails
//     ./start company anew -- stand/day/moving.ts --times=50 --only=sorted    the ways that have this in their name
//     ./start company anew -- stand/day/moving.ts --browser=webkit       in Safari, or `firefox`: see front/browser.ts
import type { BrowserContext, Page } from "playwright-core"
import { launch, settle } from "../../front/browser.ts"
import { apart } from "./apart.ts"
import { blind, wait } from "./hands.ts"

const origin = process.env.SCREENS!
if (!process.env.IN_MOVING) {
  await Bun.$`bun install --silent --frozen-lockfile`.cwd(import.meta.dir)
  process.exit(await apart(`${origin} ${process.env.SCOPE_DATABASE_URL}`, { IN_MOVING: "yes" }))
}
const said = (name: string) => process.argv.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3)
const times = Number(said("times") ?? 2), only = new RegExp(said("only") ?? "."), browser = await launch(said("browser")), sql = new Bun.SQL(process.env.SCOPE_DATABASE_URL!, { max: 4 })

type Act = (name: string, input: object) => Promise<any>
/** What the page saw: whom each text was meant for, what stood under each press shortly before, and whether it had stood there for a while. */
type Saw = { aims: (string | undefined)[]; presses: { stood?: string; isSettled: boolean }[]; drags: { stood?: string; lane?: string }[] }

/** Runs in the page before anything else, and hears every key and press first. */
const SEES = () => {
  const saw: Saw = ((window as any).saw = { aims: [], presses: [], drags: [] })
  const rows = () => [...document.querySelectorAll<HTMLElement>("[data-row]")].map((one) => ({ id: one.dataset.row!, box: one.getBoundingClientRect() })).filter(({ box }) => box.height > 0).sort((a, b) => a.box.top - b.box.top)
  const under = (all: ReturnType<typeof rows>, { clientX: x, clientY: y }: MouseEvent) => all.findLast(({ box }) => box.left <= x && x < box.right && box.top <= y && y < box.bottom)?.id
  const frames: { at: number; all: ReturnType<typeof rows> }[] = []
  const look = () => { frames.push({ at: performance.now(), all: rows() }); while (frames[0].at < performance.now() - 1_000) frames.shift(); requestAnimationFrame(look) }
  requestAnimationFrame(look)
  let aim: string | undefined, isNew = true
  addEventListener("keydown", (event) => {
    if (!event.isTrusted || event.ctrlKey || (event.key !== "Enter" && event.key.length > 1)) return
    const all = rows()
    if (event.key === "Enter") { const at = all.findIndex(({ id }) => id === aim); aim = at < 0 ? undefined : all[at + 1]?.id; isNew = true; return }
    if (isNew && saw.aims.length === 0) aim = document.querySelector("[data-cell][data-spot]")?.closest<HTMLElement>("[data-row]")?.dataset.row
    if (isNew) saw.aims.push(aim)
    isNew = false
  }, true)
  // Safari has no pointerdown for the first press after a drag.
  addEventListener("mousedown", (event) => {
    if (!event.isTrusted) return
    const now = performance.now(), stands = under(rows(), event)
    saw.presses.push({ stood: under(frames.findLast(({ at }) => at < now - 250)?.all ?? [], event), isSettled: frames.filter(({ at }) => at > now - 500).every(({ all }) => under(all, event) === stands) })
  }, true)
  addEventListener("dragstart", () => saw.drags.push({ stood: saw.presses.at(-1)?.stood }), true)
  addEventListener("drop", (event) => { saw.drags.at(-1)!.lane = (event.target as Element).closest<HTMLElement>("[data-lane]")?.dataset.lane }, true)
}

const letter = () => String.fromCharCode(97 + Math.floor(Math.random() * 26)), some = <T,>(all: T[]) => all[Math.floor(Math.random() * all.length)]
const where = (test: object) => `where=${encodeURIComponent(JSON.stringify(test))}`, named = (run: string) => where({ field: "name", has: run })
const today = new Date().toISOString().slice(0, 10)

/** Somebody's own browser, in which they are signed in, and what they do without its page. */
async function enters(who: string) {
  const context = await browser.newContext({ baseURL: origin, locale: "sv-SE", timezoneId: "Europe/Stockholm", viewport: { width: 1440, height: 900 } })
  await context.request.get(`${process.env.CONTROL}/in?pass=start-${who}&to=/`, { maxRedirects: 0 })
  const act: Act = async (name, input) => {
    const said = await (await context.request.post("/do", { data: { id: crypto.randomUUID(), steps: [{ do: name, with: input }] }, headers: { origin } })).json()
    if (!said.answers) throw new Error(JSON.stringify(said))
    return said.answers[0]
  }
  return { context, act }
}

/** The seller at a page, and a colleague who works in the same list for as long as they do. All that belongs to them has `run` in its name. */
async function meet(answer: number, does: (it: Awaited<ReturnType<typeof met>>) => Promise<void>) {
  const contexts: BrowserContext[] = [], ends: (() => unknown)[] = []
  try { await does(await met(answer, contexts, ends)) } finally {
    for (const end of ends) await end()
    for (const one of contexts) await one.close()
  }
}
async function met(answer: number, contexts: BrowserContext[], ends: (() => unknown)[]) {
  const [{ context, act: own }, { context: others, act }] = [await enters("seller"), await enters("colleague")]
  contexts.push(context, others)
  await settle(context)
  const page = await context.newPage(), { id: seller } = await own("profile", {}), run = Array.from({ length: 6 }, letter).join("")
  page.setDefaultTimeout(8_000)
  await page.addInitScript(SEES)
  if (answer > 0) await page.route("**/do", async (one) => { await wait(answer); await one.continue().catch(() => {}) })
  // Whoever writes in a record that is gone, or after somebody else has written there, is told that it was not saved.
  const refused = new Set<string>()
  page.on("response", (one) => { if (one.status() >= 400 && one.url().endsWith("/do")) for (const { with: { changes = [] } } of JSON.parse(one.request().postData() ?? "{}").steps ?? []) for (const { id } of changes) refused.add(id) })
  const [mine, companies] = [0, 1].map(() => [0, 1, 2, 3, 4].map(() => crypto.randomUUID())), theirs: string[] = []
  await act("change", { changes: [
    ...companies.map((id, n) => ({ kind: "company", id, make: true, set: { name: `${company(run, n)} Handel` } })),
    ...mine.map((id, n) => ({ kind: "deal", id, make: true, set: { name: `${"efghi"[n]} ${run} mine`, place: 1_000 + n, closes: today, stage: "qualification" } })),
  ] })
  const taken = (await act("find", { kind: "company", fields: [], order: ["made_at"], limit: 40 })).rows as { id: string }[]
  /** Goes on with something until the seller is done. */
  const keep = (work: () => Promise<unknown>, pause: number) => {
    let isOver = false
    const going = (async () => { while (!isOver) { await work().catch(() => {}); await wait(pause + 2 * pause * Math.random()) } })()
    ends.push(() => { isOver = true; return going })
  }
  let n = 0
  // Makes one at the top or among the others, moves one, or throws one away, and now and then one that the seller is about to write in.
  keep(async () => {
    const what = Math.random(), one = some(theirs)
    const set = () => ({ name: `${letter()} ${run} ${n++}`, closes: today, ...(Math.random() < 0.5 && { place: 1_000 + 5 * Math.random() }), ...(Math.random() < 0.5 && { company: some(taken).id }), ...(Math.random() < 0.5 && { amount: { amount: Math.floor(Math.random() * 1e5), currency: "SEK" } }) })
    if (what < 0.5 || !one) { const id = crypto.randomUUID(); await act("change", { changes: [{ kind: "deal", id, make: true, set: set() }] }); theirs.push(id) }
    else if (what < 0.75) await act("change", { changes: [{ kind: "deal", id: one, set: set() }] })
    else { if (what < 0.98) theirs.splice(theirs.indexOf(one), 1); await act("change", { changes: [{ kind: "deal", id: what < 0.98 ? one : some(mine), trash: true }] }) }
  }, 100)
  return {
    page, run, mine, companies, act, own, seller, keep, ...blind(page, 60),
    see: async (address: string) => { await page.goto(address); await page.locator("[data-row]").first().waitFor(); await wait(400) },
    /** What the page saw, once the others have gone and all that waited has been sent. */
    after: async () => {
      const saw = await page.evaluate(() => (window as any).saw as Saw)
      for (const end of ends) await end()
      await wait(1_500 + 6 * answer)
      const is = (await sql`SELECT id FROM deal WHERE name LIKE ${`%${run}%`} OR id IN ${sql(mine)}`).map(({ id }: { id: string }) => id)
      const stored: { record: string; now: Record<string, any> | null }[] = await sql`SELECT record, now FROM change WHERE kind = 'deal' AND by = ${seller} AND record IN ${sql(is)} ORDER BY n`
      return { ...saw, refused, has: (test: (now: Record<string, any>) => boolean) => stored.filter(({ now }) => now && test(now)).map(({ record }) => record) }
    },
  }
}

/** How often a text went where it was meant to and how often to another record. The rest went to nobody: the server refused it and said why, the row had just come under the pointer, or it was lost without a word. */
const none = { right: 0, wrong: 0, refused: 0, moved: 0, lost: 0 }, counts = new Map<string, typeof none>()
const judge = (way: string, text: string, aim: string | undefined, has: string[], refused: Set<string>, isSettled = true) => {
  const what = has.some((id) => id !== aim) ? "wrong" : has.length ? "right" : refused.has(aim ?? "") ? "refused" : isSettled ? "lost" : "moved", was = counts.get(way) ?? none
  counts.set(way, { ...was, [what]: was[what] + 1 })
  if (what === "wrong" || what === "lost") console.log(`${way}: ${what}: ${text} was meant for ${aim} and went to ${has.join(", ") || "nobody"}`)
}

/** The lists that somebody types down a column of. No other row has any of these texts. */
const DOWN: Record<string, { ask: (run: string) => string; column: string; text: (run: string, n: number) => string }> = {
  "companies in a list that somebody has arranged": { ask: named, column: "company", text: company },
  "companies in a list sorted by them": { ask: (run) => `${named(run)}&order=company`, column: "company", text: company },
  "companies in a list of those without one": { ask: (run) => where({ all: [{ field: "name", has: run }, { field: "company", empty: true }] }), column: "company", text: company },
  "names in a list sorted by them": { ask: (run) => `${named(run)}&order=name`, column: "name", text: (run, n) => `${"tbmxf"[n]} ${run} new` },
  "amounts in a list sorted by them": { ask: (run) => `${named(run)}&order=amount`, column: "amount", text: (_, n) => String([145_017, 191_013, 112_011, 177_019, 130_023][n]) },
}
function company(run: string, n: number) { return `${run}${"dbeca"[n]}` }

/** A view of the seller's own: a list, a board by step, or a calendar by the day that a deal is to be closed. */
const view = (looks: string, by?: string) => async ({ run, own, seller }: { run: string; own: Act; seller: string }) => {
  const id = crypto.randomUUID()
  await own("change", { changes: [{ kind: "view", id, make: true, set: { name: run, looks, owner: seller, ask: { kind: "deal", where: { field: "name", has: run } }, columns: ["name", "amount", ...(by ? [] : ["company"])].map((field) => ({ field })), ...(by && { groups: { by, ...(looks === "calendar" && { per: "week" }) } }) } }] })
  return `/objects/deals?viewId=${id}`
}

const down = (way: string, list: string, answer: number) => meet(answer, async (it) => {
  const { page, run, mine, companies, see, type, keys, after } = it, { ask, column, text } = DOWN[list]
  await see(`${await view("table")(it)}&${ask(run)}`)
  const cell = await page.evaluate(([mine, column]) => {
    const all = [...document.querySelectorAll<HTMLElement>("[data-row]")].filter(({ dataset }) => mine.includes(dataset.row!)).flatMap((row) => row.querySelector(`[data-cell=${column}]`)?.getBoundingClientRect() ?? [])
    const [first] = all.filter(({ top }) => top > 150 && top < 600).sort((a, b) => a.top - b.top)
    return first && { x: first.right - 5, y: first.top + 16 }
  }, [mine, column] as const)
  if (!cell) return
  await page.mouse.click(cell.x, cell.y); await wait(150)
  await page.keyboard.press("Control+a")
  for (let n = 0; n < 5; n++) { await type(text(run, n)); await keys("Enter") }
  const { aims, refused, has } = await after()
  aims.forEach((aim, n) => { if (aim) judge(way, text(run, n), aim, has((now) => column === "company" ? now.company === companies[n] : column === "amount" ? Number(now.amount?.amount) === Number(text(run, n)) : now.name === text(run, n)), refused) })
})

/** Brings the mouse to a place as a hand does, or finds it there already, and presses a moment later. */
async function aim(page: Page, { x, y }: { x: number; y: number }) {
  if (Math.random() < 0.5) for (let n = 12; n >= 0; n--) { await page.mouse.move(x - 12 * n, y + 9 * n); await wait(25) } else { await page.mouse.move(x, y); await wait(300) }
  await wait(30 + Math.random() * 120)
  await page.mouse.down(); await wait(70)
}
/** The middles of what stands in sight, or a place near the right edge of each. */
const places = (page: Page, of: string, edge = 0) => page.locator(of).evaluateAll((all, edge) => all.map((one) => one.getBoundingClientRect()).filter(({ top, height }) => height > 0 && top > 150 && top < 700).map(({ x, y, right, width, height }) => ({ x: edge ? right - edge : x + width / 2, y: y + Math.min(height / 2, 200) })), edge)

/** Presses rows or cards and types an amount after each press. */
const press = (at: (it: { run: string; own: Act; seller: string }) => Promise<string>, spot: string) => (way: string, _: string, answer: number) => meet(answer, async (it) => {
  const { page, see, type, keys, after } = it, typed: string[] = [], told: boolean[] = []
  await see(await at(it))
  for (let n = 0; n < 8; n++) {
    const to = some((await places(page, spot, 8)).slice(0, 8))
    if (!to) continue
    await aim(page, to); await page.mouse.up(); await wait(60)
    typed.push(String(200_000 + 1_000 * n + Math.floor(Math.random() * 999)))
    await page.keyboard.press("Control+a"); await type(typed.at(-1)!)
    told.push(await page.getByText("Det du skriver sparas inte någonstans").count() > 0)
    await keys("Enter", "Escape", "Escape", "Escape")
    await wait(answer)
  }
  const { presses, refused, has } = await after()
  typed.forEach((text, n) => judge(way, text, presses[n].stood, has((now) => Number(now.amount?.amount) === Number(text)), refused, presses[n].isSettled && !told[n]))
})

/** Drags cards of a board to another column. Others leave each card in the column where it is. */
const drag = (way: string, _: string, answer: number) => meet(answer, async (it) => {
  const { page, see, after } = it
  await see(await view("board", "stage")(it))
  for (let n = 0; n < 6; n++) {
    const from = some(await places(page, "[data-lane=qualification] [data-card]")), to = await page.locator("[data-lane]").nth(1 + (n % 3)).boundingBox()
    if (!from || !to) continue
    await aim(page, from)
    await page.mouse.move(from.x + 20, from.y + 10, { steps: 3 }); await page.mouse.move(to.x + to.width / 2, to.y + 200, { steps: 6 }); await wait(200)
    await page.mouse.up(); await wait(300 + answer)
  }
  const { drags, refused, has } = await after()
  for (const { stood, lane } of drags) if (stood && lane) judge(way, `the card to ${lane}`, stood, has((now) => now.stage === lane).filter((id) => id === stood || !drags.some((one) => one.stood === id && one.lane === lane)), refused)
})

/** Presses what waits in the inbox, which opens it and marks it as read, while others give the seller more to do. */
const inbox = (way: string, _: string, answer: number) => meet(answer, async ({ page, act, seller, keep }) => {
  let n = 0
  keep(() => act("change", { changes: [{ kind: "task", id: crypto.randomUUID(), make: true, set: { title: `Ring ${n++}`, owner: seller, due: new Date(Date.now() - Math.random() * 9e8).toISOString() } }] }), 150)
  for (let n = 0; n < 8; n++) {
    await page.goto("/inbox"); await page.locator("button[data-row]").first().waitFor(); await wait(600)
    const to = some(await places(page, "button[data-row]"))
    if (!to) continue
    await aim(page, to); await page.mouse.up(); await wait(150)
    const opened = decodeURIComponent(new URL(page.url()).pathname.split("/")[2] ?? ""), { stood, isSettled } = (await page.evaluate(() => (window as any).saw as Saw)).presses.at(-1)!
    judge(way, "the press", stood, opened ? [opened] : [], new Set(), isSettled)
  }
})

const WAYS: Record<string, (way: string, name: string, answer: number) => Promise<void>> = {
  ...Object.fromEntries(Object.keys(DOWN).map((list) => [list, down])),
  "a press in a list": press(view("table"), "[data-row] [data-cell=amount]"),
  "a press on a board": press(view("board", "stage"), "[data-card] > * > :nth-child(2) > *"),
  "a press in a calendar": press(view("calendar", "closes"), "[data-card] > * > :nth-child(2) > *"),
  "a card dragged on a board": drag,
  "a press in the inbox": inbox,
}
const queue = Array.from({ length: times }, () => [0, 300].flatMap((answer) => Object.keys(WAYS).filter((name) => only.test(name)).map((name) => ({ name, answer })))).flat()
await Promise.all([0, 1, 2].map(async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { name, answer } = next, way = `${name}, ${answer} ms`
    await WAYS[name](way, name, answer).catch((error) => console.log(`${way}: stopped: ${(error as Error).message.slice(0, 300)}`))
  }
}))
await browser.close(); await sql.close()
const says = ({ right, wrong, refused, moved, lost }: typeof none) => `${right} where they were meant to go, ${wrong} to another record, ${refused} refused since others had thrown it away or written there, ${moved} for nobody since the row had just come there, ${lost} lost`
for (const [way, one] of [...counts].sort(([a], [b]) => a.localeCompare(b))) console.log(`${way}: ${says(one)}`)
const all = [...counts.values()].reduce((sum, { right, wrong, refused, moved, lost }) => ({ right: sum.right + right, wrong: sum.wrong + wrong, refused: sum.refused + refused, moved: sum.moved + moved, lost: sum.lost + lost }), none)
console.log(`All together: ${says(all)}`)
process.exit(all.wrong + all.lost > 0 || all.right === 0 ? 1 : 0)
