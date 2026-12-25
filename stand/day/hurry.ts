#!/usr/bin/env bun
// A seller in a hurry: makes contacts, notes, tasks and deals with the keyboard and never waits for the page, on a quick line and on one with
// 300 ms an answer, with records on a page of their own and beside the list. Then it holds what is stored against what was meant.
//
//     ./start company anew -- stand/day/hurry.ts        some three minutes. It ends with 1 when something does not hold
//     ./start company anew -- stand/day/hurry.ts --browser=webkit     in Safari, or `firefox`: see front/browser.ts
//     ./start company anew -- stand/day/hurry.ts --answer=1000        on a line that takes a second for each answer
//     ./start company anew -- stand/day/hurry.ts --cpu=6              on a machine that is six times slower, in Chromium
import type { BrowserContext, Page } from "playwright-core"
import { launch, settle } from "../../front/browser.ts"
import { apart } from "./apart.ts"
import { grow } from "./arranged.ts"
import { blind, wait } from "./hands.ts"

const said = (name: string) => process.argv.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3)
const origin = process.env.SCREENS!, named = said("browser"), slow = Number(said("answer") ?? 300), cpu = Number(said("cpu") ?? 1)
if (!process.env.IN_HURRY) {
  await Bun.$`bun install --silent --frozen-lockfile`.cwd(import.meta.dir)
  process.exit(await apart(origin, { IN_HURRY: "yes" }))
}
const browser = await launch(named)

/** How long somebody takes for a key who does not look at the screen. */
const PACE = 60
type Meant = Record<string, unknown>
let held = 0, lost = 0

/** Somebody's own browser, in which they are signed in. */
async function lets_in(who: string) {
  const context = await browser.newContext({ baseURL: origin, locale: "sv-SE", timezoneId: "Europe/Stockholm", viewport: { width: 1440, height: 900 } })
  await context.request.get(`${process.env.CONTROL}/in?pass=start-${who}&to=/`, { maxRedirects: 0 })
  return context
}
const acts = (context: BrowserContext) => async (name: string, input: object) => (await (await context.request.post("/do", { data: { id: crypto.randomUUID(), steps: [{ do: name, with: input }] }, headers: { origin } })).json()).answers[0]

/** Where Tab leads hangs on how a company has arranged its pages, so one that has not has these arranged. */
async function begin() {
  const context = await lets_in("admin"), act = acts(context), { rows } = await act("find", { kind: "page", fields: ["kind"], where: { field: "sort", is: "record" } })
  const block = (more: object) => ({ id: crypto.randomUUID(), title: "Fields", ...more }), fields = (...fields: string[]) => block({ type: "fields", rest: "shown", groups: [{ fields }] })
  const blocks = { person: [fields("email", "phone", "company", "title")], task: [fields("due", "state", "owner"), block({ type: "field", field: "body", looks: "editor" })] }
  for (const [kind, all] of Object.entries(blocks)) if (!rows.some((one: Meant) => one.kind === kind)) await act("change", { changes: [{ kind: "page", id: crypto.randomUUID(), make: true, set: { sort: "record", kind, layout: { tabs: [{ id: crypto.randomUUID(), title: "Home", blocks: all }] } } }] })
  await context.close()
}

/** `grown` is a company with forms of its own for what is new. There somebody says when it is done, and a name stands in one box. */
async function hurries(who: string, answer: number, beside: boolean, grown = false) {
  const context = await lets_in(who)
  await settle(context)
  const page: Page = await context.newPage(); page.setDefaultTimeout(8_000 * cpu)
  if (cpu > 1) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: cpu })
  const act = acts(context), { type, keys } = blind(page, PACE)
  const settled = () => wait(2_500 + 5 * answer)
  const go = async (path: string) => { await page.goto(path); await page.getByText("Alternativ", { exact: true }).waitFor(); await wait(300) }
  /** Presses New above a list and types on at once. */
  const make = async (list: string) => { await go(`/objects/${list}`); await page.getByRole("button", { name: "Skapa ny post" }).last().click() }
  /** On a busy machine it may come late, which is no fault. What is lost does not come at all. */
  const holds = async (what: string, read: () => Promise<unknown>, meant: unknown) => {
    await settled()
    let is = await read()
    for (let tries = 0; tries < 30 && JSON.stringify(is) !== JSON.stringify(meant); tries++) { await wait(1_000); is = await read() }
    if (JSON.stringify(is) === JSON.stringify(meant)) return void held++
    lost++; console.log(`${who}, ${answer} ms, ${beside ? "beside" : "on a page"}: ${what}\n   stored ${JSON.stringify(is)}\n   meant  ${JSON.stringify(meant)}`)
  }
  const plain = (value: any) => value?.name ?? value?.amount ?? value ?? null
  const stored = (row: Meant, meant: Meant) => Object.fromEntries(Object.keys(meant).map((field) => [field, plain(row[field])]))
  const inDeals = async (field: string, ids: string[]) => { const { rows } = await act("find", { kind: "deal", fields: [field], where: { field: "id", is: ids } }); return ids.map((id) => plain(rows.find((one: Meant) => one.id === id)?.[field])) }
  /** What they made last has to be this. */
  const made = async (kind: string, meant: Meant) => {
    await holds(`a new ${kind}`, async () => stored((await act("find", { kind, fields: Object.keys(meant), where: { field: "made_by", is: "me" }, order: ["-made_at"], limit: 1 })).rows[0] ?? {}, meant), meant)
  }
  // Closing the panel takes steps back in the browser, and nobody types another address within the tenth of a second that they take.
  const tries = async (what: string, does: () => Promise<void>) => { try { await does() } catch (error) { lost++; console.log(`${who}, ${answer} ms: ${what} stopped: ${(error as Error).message.slice(0, 400)}`) } await keys("Escape", "Escape"); await wait(500) }

  if (beside) { await page.goto("/settings/experience"); await page.getByText("Sidopanel", { exact: true }).click({ force: true }); await settled() }
  if (answer > 0) await page.route("**/do", async (one) => { await wait(answer); await one.continue().catch(() => {}) })

  const n = String(Math.floor(Math.random() * 1e6)).padStart(6, "0"), done = grown ? "Control+Enter" : "Enter", ends = async () => { if (grown) await keys(done) }
  await tries("a contact with Tab", async () => {
    await make("people")
    for (const one of [...(grown ? ["Nils Holm"] : ["Nils", "Holm"]), `n${n}@holm.example.test`, `0701${n}`, "älvsjö h"]) { await type(one); await keys("Tab") }
    await type("VD"); await keys(done)
    await made("person", { given: "Nils", family: "Holm", email: `n${n}@holm.example.test`, phone: `+46701${n}`, company: "Älvsjö Handel AB", title: "VD" })
  })
  await tries("a whole name", async () => { await make("people"); await type("Berit Ågren-Öst"); await keys(done); await made("person", { given: "Berit", family: "Ågren-Öst" }) })
  // G and C one after the other lead to the companies, but not in a sentence.
  await tries("a note", async () => { await make("notes"); await type("Möte"); await keys("Enter"); await type("Gick bra. gc De vill ha tre."); await ends(); await made("note", { title: "Möte", body: "Gick bra. gc De vill ha tre." }) })
  await tries("a task", async () => { await make("tasks"); await type("Ring"); await keys("Enter"); await type("Glöm inte c"); await keys("ArrowLeft"); await type("g"); await ends(); await made("task", { title: "Ring", body: "Glöm inte gc" }) })
  await tries("a task with a time", async () => { await make("tasks"); await type("Skicka avtal"); await keys("Tab"); if (grown) { await type("Med bilaga"); await keys("Tab") } await type("2027-02-01 14:00"); await keys(done); await made("task", { title: "Skicka avtal", due: "2027-02-01T13:00:00+00:00" }) })
  if (grown) {
    // With Enter after a name, also after a company, which leads to its own page. After an address or a number it asks for one more.
    await tries("a contact with Enter", async () => {
      await make("people")
      for (const [one, on] of [["Moa Holm", "Enter"], [`e${n}@holm.example.test`, "Tab"], [`0704${n}`, "Tab"], ["stenvik b", "Enter"]]) { await type(one); await keys(on) }
      await type("Inköpare"); await keys(done)
      await made("person", { given: "Moa", family: "Holm", email: `e${n}@holm.example.test`, phone: `+46704${n}`, company: "Stenvik Bygg AB", title: "Inköpare" })
    })
    await tries("a deal", async () => {
      await make("deals"); await type("Nät i Umeå"); await keys("Tab"); await type("lövberga b"); await keys("Enter", "Tab", "Tab"); await type("250 000"); await keys(done)
      await made("deal", { name: "Nät i Umeå", company: "Lövberga Bygg AB", contact: null, amount: 250_000 })
    })
    await tries("a customer", async () => { await make("companies"); await type(`Nya ${n} AB`); await keys("Enter"); await type(`nya${n}.example.test`); await keys(done); await made("company", { name: `Nya ${n} AB`, domain: `nya${n}.example.test` }) })
    // The last field of its form, with a button for the others under it.
    await tries("a list", async () => { await make("lists"); await type(`Kunder ${n}`); await keys("Enter"); await type("xy"); await keys(done); await made("list", { name: `Kunder ${n}` }) })
  }
  await tries("a column of companies", async () => {
    const ids = [0, 1, 2].map(() => crypto.randomUUID())
    for (const at of [2, 1, 0]) await act("change", { changes: [{ kind: "deal", id: ids[at], make: true, set: { name: `Hurry ${at}` } }] })
    // A company may have its deals open as a board, so this is a table of their own. The other seller makes deals in the same second, and a press on
    // a row that has only just come under the pointer counts for none.
    const view = crypto.randomUUID()
    await act("change", { changes: [{ kind: "view", id: view, make: true, set: { name: "Hurry", looks: "table", ask: { kind: "deal", where: { field: "made_by", is: "me" }, order: ["-made_at"] }, columns: [{ field: "name", width: 200 }, { field: "company", width: 200 }], owner: "me" } }] })
    await go(`/objects/deals?viewId=${view}`); await wait(1_000 + 3 * answer)
    // The other seller makes deals in the same list. A press on a row that has just moved opens nothing, and whoever sees that presses again.
    for (let n = 0; n < 5 && !(await page.locator("[data-cell][data-spot]").count()); n++) { await wait(400); await page.locator(`[data-row="${ids[0]}"] [data-cell=company]`).click({ position: { x: 145, y: 16 } }); await wait(100) }
    for (const one of ["lövberga b", "stenvik b", "tallmo b"]) { await type(one); await keys("Enter") }
    await holds("a column of companies", () => inDeals("company", ids), ["Lövberga Bygg AB", "Stenvik Bygg AB", "Tallmo Bygg AB"])
  })
  await tries("an amount changed in its middle", async () => {
    const ids = [0, 1].map(() => crypto.randomUUID())
    await act("change", { changes: ids.map((id, at) => ({ kind: "deal", id, make: true, set: { name: `Hurry with ${at}`, amount: { amount: [100_000, 500_000][at], currency: "SEK" } } })) })
    for (const [at, to, digits, late] of [[0, ["Home"], "12", 1_500], [1, ["End", "ArrowLeft", "ArrowLeft", "ArrowLeft", "ArrowLeft"], "99", 600]] as const) {
      // The box is fetched, and comes after all that is typed in it or in the midst of that.
      await page.route(/CurrencyInput/, async (one) => { await wait(late); await one.continue().catch(() => {}) }, { times: 1 })
      await page.goto(`/object/deal/${ids[at]}`); await page.locator("[data-field=amount]").first().click(); await wait(300)
      await keys(...to); await type(digits); await keys("Enter")
      // Whoever left now would take along what has not come into the box yet. So this waits until another amount is stored, right or wrong.
      for (let tries = 0; tries < 60 && (await inDeals("amount", ids))[at] === [100_000, 500_000][at]; tries++) await wait(500)
    }
    await holds("an amount changed in its middle", () => inDeals("amount", ids), [12_100_000, 50_099_000])
  })
  // An address or a number that is there opens as a list, without a box to write in.
  await tries("a contact with more to it", async () => {
    const id = crypto.randomUUID(), first = { email: `m${n}@holm.example.test`, phone: `+46703${n}` }
    await act("change", { changes: [{ kind: "person", id, make: true, set: { given: "Mona", ...first } }] })
    await page.goto(`/object/person/${id}`); await page.locator("[data-field=email]").first().click({ position: { x: 1, y: 12 } }); await wait(300)
    await keys("Tab"); await type(`0702${n}`); await keys("Enter", "Tab"); await type("tallmo b"); await keys("Tab"); await type("VD"); await keys("Enter")
    const meant: Meant = { ...first, more_phones: [`+46702${n}`], company: "Tallmo Bygg AB", title: "VD" }
    await holds("a contact with more to it", async () => stored((await act("find", { kind: "person", fields: Object.keys(meant), where: { field: "id", is: id } })).rows[0] ?? {}, meant), meant)
  })
  await tries("a search", async () => { await go("/objects/tasks"); await keys("/"); await type("norrsken data"); await keys("Enter"); await holds("a search", async () => /object(\/|%2F)company/.test(page.url()), true) })
  await tries("a filter", async () => { await go("/objects/companies"); await page.getByText("Filtrera", { exact: true }).click(); await wait(200); await type("kontoin"); await keys("Enter"); await wait(200); await type("kerst"); await keys("Enter"); await holds("a filter", async () => await page.getByText(/Kontoinnehavare: Kerstin Kollega/).count() > 0, true) })
  await context.close()
}

/**
 * Somebody who writes all of it blindly and saves as soon as they see the form: each answer takes two seconds, and so does what the page still has
 * to fetch, such as the box for a text. They save with the keys, or with a press on the button. What was typed is there, and once. When a box never
 * comes they are told so, and the next press creates the rest.
 */
async function saves_at_once(who: string) {
  const context = await lets_in(who); await settle(context)
  const page: Page = await context.newPage(), act = acts(context), { type, keys } = blind(page, 20)
  page.setDefaultTimeout(20_000)
  // Safari draws nothing new while a style is on its way, so of what never comes only the box itself is held back.
  let late = 0, isLost = false
  // The record that has just been made may still be opening, and Firefox gives up one of the two pages then.
  const go = async (path: string) => { await page.goto(path).catch(() => page.goto(path)); await page.getByText("Alternativ", { exact: true }).waitFor(); await wait(500) }
  await page.route(/\/do$/, async (one) => { await wait(late); await one.continue().catch(() => {}) })
  await page.route(/\/assets\//, async (one) => { if (isLost && one.request().url().endsWith(".js")) return; await wait(late); await one.continue().catch(() => {}) })
  const n = String(Math.floor(Math.random() * 1e6)).padStart(6, "0")
  const tries: [string, string, (called: string) => Promise<void>, (called: string) => Meant][] = [
    ["notes", "note", async (called) => { await type(called); await keys("Enter"); await type("Tre åäö, tack.") }, (title) => ({ title, body: "Tre åäö, tack." })],
    ["tasks", "task", async (called) => { await type(called); await keys("Enter"); await type("Ring först.") }, (title) => ({ title, body: "Ring först." })],
    ["people", "person", async (called) => { await type(`Eva ${called}`); await keys("Tab"); await type(`${called}@holm.example.test`); await keys("Tab"); await type(`0705${n}`); await keys("Tab"); await type("älvsjö h"); await keys("Enter"); await type("VD") }, (called) => ({ family: called, email: `${called.toLowerCase()}@holm.example.test`, phone: `+46705${n}`, company: "Älvsjö Handel AB", title: "VD" })],
    ["companies", "company", async (called) => { await type(called); await keys("Enter"); await type(`${called}.example.test`) }, (name) => ({ name, domain: `${name.toLowerCase()}.example.test` })],
    ["deals", "deal", async (called) => { await type(called); await keys("Tab"); await type("lövberga b"); await keys("Enter", "Tab", "Tab"); await type("99 500") }, (name) => ({ name, company: "Lövberga Bygg AB", amount: 99_500 })],
  ]
  for (const [list, kind, writes, meant] of tries) for (const by of ["Keys", "Press"]) {
    const called = `${by}${kind}${n}`, what = `${who} saves a ${kind} at once, with ${by === "Keys" ? "Ctrl+Enter" : "a press"}`
    late = 0
    try {
      await go(`/objects/${list}`)
      late = 2_000
      await page.getByRole("button", { name: "Skapa ny post" }).last().click()
      await writes(called)
      await page.getByRole("heading", { name: /^Skapa / }).waitFor()
      if (by === "Keys") await keys("Control+Enter")
      else await page.getByRole("button", { name: /^Skapa/ }).last().click()
      const label = kind === "person" ? "family" : kind === "note" || kind === "task" ? "title" : "name", is = meant(called), read = async () => (await act("find", { kind, fields: Object.keys(is), where: { field: label, is: called }, limit: 5 })).rows
      let rows = await read()
      for (let tries = 0; tries < 30 && rows.length === 0; tries++) { await wait(1_000); rows = await read() }
      await wait(1_000); rows = await read()
      const stored = rows.map((row: any) => Object.fromEntries(Object.keys(is).map((field) => [field, row[field]?.name ?? row[field]?.amount ?? row[field] ?? null])))
      if (JSON.stringify(stored) === JSON.stringify([is])) held++
      else { lost++; console.log(`${what}\n   stored ${JSON.stringify(stored)}\n   meant  ${JSON.stringify([is])}`) }
    } catch (error) { lost++; console.log(`${what} stopped: ${(error as Error).message.slice(0, 400)}`) }
  }
  try {
    late = 0
    await go("/objects/notes")
    await page.getByRole("button", { name: "Skapa ny post" }).last().click(); await page.getByRole("textbox", { name: "Titel" }).waitFor()
    isLost = true
    await type(`Lost${n}`); await keys("Enter"); await type("Det här kom aldrig fram"); await keys("Control+Enter")
    const told = page.getByText("Det här kom aldrig fram"); await told.waitFor({ timeout: 15_000 })
    const read = async () => (await act("find", { kind: "note", fields: ["title", "body"], where: { field: "title", is: `Lost${n}` } })).rows.map(({ title, body }: any) => ({ title, body }))
    const before = await read(); await keys("Control+Enter"); await wait(3_000)
    const after = await read()
    if (before.length === 0 && after.length === 1 && (await told.count()) > 0) held++
    else { lost++; console.log(`${who}: a box that never comes\n   before ${JSON.stringify(before)}, after ${JSON.stringify(after)}, told ${await told.count()}`) }
  } catch (error) { lost++; console.log(`${who}: a box that never comes stopped: ${(error as Error).message.slice(0, 400)}`) }
  await context.close()
}

await begin()
await Promise.all([hurries("seller", 0, false).then(() => hurries("seller", slow, false)), hurries("colleague", 0, true).then(() => hurries("colleague", slow, true))])
// The same in a company that has worked with Scope for years, where whoever sells may often do more than a seller.
await grow()
await Promise.all([hurries("admin", 0, false, true).then(() => hurries("admin", slow, false, true)), hurries("colleague", 0, true, true), saves_at_once("seller")])
await browser.close()
console.log(`${browser.browserType().name()} ${browser.version()}: ${held} as meant, ${lost} not`)
process.exit(lost > 0 ? 1 : 0)
