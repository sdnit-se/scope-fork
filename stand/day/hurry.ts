#!/usr/bin/env bun
// A seller in a hurry: makes contacts, notes, tasks and deals with the keyboard and never waits for the page, on a quick line and on one with
// 300 ms an answer, with records on a page of their own and beside the list. Then it holds what is stored against what was meant.
//
//     ./start company anew -- stand/day/hurry.ts        some three minutes. It ends with 1 when something does not hold
import type { Page } from "playwright-core"
import { apart } from "./apart.ts"
import { wait } from "./hands.ts"

const origin = process.env.SCREENS!
if (!process.env.IN_HURRY) {
  await Bun.$`bun install --silent --frozen-lockfile`.cwd(import.meta.dir)
  process.exit(await apart(origin, { IN_HURRY: "yes" }))
}
const { chromium } = await import("playwright-core")
const browser = await chromium.launch()

/** How long somebody takes for a key who does not look at the screen. */
const PACE = 60
type Meant = Record<string, unknown>
let held = 0, lost = 0

async function hurries(who: string, answer: number, beside: boolean) {
  const context = await browser.newContext({ baseURL: origin, locale: "sv-SE", timezoneId: "Europe/Stockholm", viewport: { width: 1440, height: 900 } })
  await context.request.get(`${process.env.CONTROL}/in?pass=start-${who}&to=/`, { maxRedirects: 0 })
  const page: Page = await context.newPage(); page.setDefaultTimeout(8_000)
  const act = async (name: string, input: object) => (await (await context.request.post("/do", { data: { id: crypto.randomUUID(), steps: [{ do: name, with: input }] }, headers: { origin } })).json()).answers[0]
  // Playwright writes å without a key, which reaches nobody where nothing takes text yet.
  const chromium = await context.newCDPSession(page)
  const type = async (text: string) => {
    for (const key of text) {
      for (const type of ["keyDown", "keyUp"] as const) await chromium.send("Input.dispatchKeyEvent", { type, key, ...(type === "keyDown" && { text: key, unmodifiedText: key }), ...(/[a-z]/i.test(key) && { code: `Key${key.toUpperCase()}` }) })
      await wait(PACE)
    }
  }
  const keys = async (...all: string[]) => { for (const one of all) { await page.keyboard.press(one); await wait(PACE) } }
  const settled = () => wait(2_500 + 5 * answer)
  const go = async (path: string) => { await page.goto(path); await page.getByText("Alternativ", { exact: true }).waitFor(); await wait(300) }
  /** Presses New above a list and types on at once. */
  const make = async (list: string) => { await go(`/objects/${list}`); await page.getByRole("button", { name: "Skapa ny post" }).last().click() }
  const holds = (what: string, is: unknown, meant: unknown) => {
    if (JSON.stringify(is) === JSON.stringify(meant)) return void held++
    lost++; console.log(`${who}, ${answer} ms, ${beside ? "beside" : "on a page"}: ${what}\n   stored ${JSON.stringify(is)}\n   meant  ${JSON.stringify(meant)}`)
  }
  const plain = (value: any) => value?.name ?? value?.amount ?? value ?? null
  /** What they made last has to be this. */
  const made = async (kind: string, meant: Meant) => {
    await settled()
    const { rows: [row = {}] } = await act("find", { kind, fields: Object.keys(meant), where: { field: "made_by", is: "me" }, order: ["-made_at"], limit: 1 })
    holds(`a new ${kind}`, Object.fromEntries(Object.keys(meant).map((field) => [field, plain(row[field])])), meant)
  }
  // Closing the panel takes steps back in the browser, and nobody types another address within the tenth of a second that they take.
  const tries = async (what: string, does: () => Promise<void>) => { try { await does() } catch (error) { lost++; console.log(`${who}, ${answer} ms: ${what} stopped: ${(error as Error).message.slice(0, 400)}`) } await keys("Escape", "Escape"); await wait(500) }

  if (beside) { await page.goto("/settings/experience"); await page.getByText("Sidopanel", { exact: true }).click({ force: true }); await settled() }
  if (answer > 0) await page.route("**/do", async (one) => { await wait(answer); await one.continue().catch(() => {}) })

  const n = String(Math.floor(Math.random() * 1e6)).padStart(6, "0")
  await tries("a contact with Tab", async () => {
    await make("people")
    for (const one of ["Nils", "Holm", `n${n}@holm.example.test`, `0701${n}`, "älvsjö h"]) { await type(one); await keys("Tab") }
    await type("VD"); await keys("Enter")
    await made("person", { given: "Nils", family: "Holm", email: `n${n}@holm.example.test`, phone: `+46701${n}`, company: "Älvsjö Handel AB", title: "VD" })
  })
  await tries("a whole name", async () => { await make("people"); await type("Berit Ågren-Öst"); await keys("Enter"); await made("person", { given: "Berit", family: "Ågren-Öst" }) })
  // G and C one after the other lead to the companies, but not in a sentence.
  await tries("a note", async () => { await make("notes"); await type("Möte"); await keys("Enter"); await type("Gick bra. gc De vill ha tre."); await made("note", { title: "Möte", body: "Gick bra. gc De vill ha tre." }) })
  await tries("a task", async () => { await make("tasks"); await type("Ring"); await keys("Enter"); await type("Glöm inte gc"); await made("task", { title: "Ring", body: "Glöm inte gc" }) })
  await tries("a task with a time", async () => { await make("tasks"); await type("Skicka avtal"); await keys("Tab"); await type("2027-02-01 14:00"); await keys("Enter"); await made("task", { title: "Skicka avtal", due: "2027-02-01T13:00:00+00:00" }) })
  await tries("a column of companies", async () => {
    const ids = [0, 1, 2].map(() => crypto.randomUUID())
    for (const at of [2, 1, 0]) await act("change", { changes: [{ kind: "deal", id: ids[at], make: true, set: { name: `Hurry ${at}` } }] })
    await go("/objects/deals"); await wait(1_000 + 3 * answer)
    await page.locator(`[data-row="${ids[0]}"] [data-cell=company]`).click({ position: { x: 145, y: 16 } })
    for (const one of ["lövberga b", "stenvik b", "tallmo b"]) { await type(one); await keys("Enter") }
    await settled()
    const { rows } = await act("find", { kind: "deal", fields: ["company"], where: { field: "id", is: ids } })
    holds("a column of companies", ids.map((id) => plain(rows.find((one: Meant) => one.id === id)?.company)), ["Lövberga Bygg AB", "Stenvik Bygg AB", "Tallmo Bygg AB"])
  })
  await tries("a search", async () => { await go("/objects/tasks"); await keys("/"); await type("norrsken data"); await keys("Enter"); await settled(); holds("a search", /object(\/|%2F)company/.test(page.url()), true) })
  await tries("a filter", async () => { await go("/objects/companies"); await page.getByText("Filtrera", { exact: true }).click(); await wait(200); await type("kontoin"); await keys("Enter"); await wait(200); await type("kerst"); await keys("Enter"); await settled(); holds("a filter", await page.getByText(/Kontoinnehavare: Kerstin Kollega/).count() > 0, true) })
  await context.close()
}

await Promise.all([hurries("seller", 0, false).then(() => hurries("seller", 300, false)), hurries("colleague", 0, true).then(() => hurries("colleague", 300, true))])
await browser.close()
console.log(`${held} as meant, ${lost} not`)
process.exit(lost > 0 ? 1 : 0)
