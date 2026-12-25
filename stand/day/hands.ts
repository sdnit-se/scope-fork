// What a person does with a page, for the steps of the day. After each of these the page is given the time it takes until nothing on it moves
// any more, and that time is what the step took. So a slow page makes a step slower, and never wrong.
import type { Locator, Page, Request } from "playwright-core"
import { renamed } from "./compare.ts"

/** Runs in every page before anything else, and knows when something on it last changed. */
const WATCHED = `(() => {
  let last = 0
  new MutationObserver(() => { last = performance.now() }).observe(document, { subtree: true, childList: true, characterData: true })
  window.still = () => performance.now() - last
})()`

/** Has it be another time in a page, or here. Chromium itself cannot be told so: with a library between it and its clock it waits in circles. */
export const shifted = (ms: number) => `globalThis.Date = new Proxy(Date, {
  construct: (real, given, as) => Reflect.construct(real, given.length ? given : [real.now() + ${ms}], as),
  apply: (real) => new real(real.now() + ${ms}).toString(),
  get: (real, name) => (name === "now" ? () => real.now() + ${ms} : Reflect.get(real, name)),
})`

const QUIET = 300, PATIENCE = 90_000
export const took = new WeakMap<Page, number>()
const asked = new WeakMap<Page, Map<Request, { asked: number; answered?: number }>>()

export const wait = (ms: number) => new Promise((go) => setTimeout(go, ms))

/** Types and presses keys as somebody does who does not look at the screen, one after the other whatever the page is doing. */
export function blind(page: Page, pace: number) {
  // Playwright has an American keyboard, and writes å without a key, which reaches nobody where nothing takes text yet.
  const type = async (text: string) => {
    for (const key of text) {
      if (/[ -~]/.test(key)) await page.keyboard.press(key)
      else if (await page.evaluate((key) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })), key)) await page.keyboard.insertText(key)
      await wait(pace)
    }
  }
  return { type, keys: async (...all: string[]) => { for (const one of all) { await page.keyboard.press(one); await wait(pace) } } }
}

/** What every page has asked the server for since somebody last looked, whoever's it is: the operations of a call, or its address. */
export const calls: { page: Page; what: string }[] = []
const asks = (one: Request) => {
  const { pathname } = new URL(one.url())
  if (/^\/(assets|images|icons|build-version)|\.(js|css|svg|png|woff2?|webmanifest|txt|wasm|ico|html)$/.test(pathname)) return undefined
  if (pathname !== "/do") return one.resourceType() === "document" ? undefined : pathname.replace(/\/[0-9a-f-]{36}/g, "/…")
  try { return (JSON.parse(one.postData() ?? "{}").steps as { do: string }[]).map((step) => step.do).join(" + ") } catch { return "/do" }
}

/** Keeps count of what a page asks for. */
export async function watch(page: Page) {
  const open = new Map<Request, { asked: number; answered?: number }>()
  asked.set(page, open)
  await page.addInitScript(WATCHED)
  page.on("request", (one) => { open.set(one, { asked: performance.now() }); const what = asks(one); if (what) calls.push({ page, what }) })
  page.on("response", (one) => { const it = open.get(one.request()); if (it) it.answered = performance.now() })
  for (const over of ["requestfinished", "requestfailed"] as const) page.on(over, (one) => open.delete(one))
}

/** Whether something is still on its way. An answer that has begun and does not end is a line that the page listens on. */
const coming = (one: { asked: number; answered?: number }) => (one.answered ? performance.now() - one.answered < 1_000 : performance.now() - one.asked < 30_000)

/** Waits until the page and what it frames are at rest. */
export async function rest(page: Page, since = performance.now()) {
  let at = performance.now()
  for (const from = at; performance.now() - from < PATIENCE; ) {
    const all = await Promise.all(page.frames().map((f) => f.evaluate("window.still?.()").catch(() => 0))) as (number | undefined)[]
    const latest = [...(asked.get(page)?.values() ?? [])].some(coming) ? 0 : Math.min(...all.map((one) => one ?? Infinity))
    at = performance.now() - latest
    if (latest >= QUIET) break
    await wait(Math.max(20, QUIET - latest))
  }
  took.set(page, (took.get(page) ?? 0) + Math.max(0, at - since))
}

/** Does one thing and lets the page come to rest. */
export async function then(page: Page, thing: () => Promise<unknown>) {
  const since = performance.now()
  await thing()
  await rest(page, since)
}

const seen = (one: Locator) => one.filter({ visible: true })
export const says = (page: Page, words: string | RegExp) => seen(page.getByText(words)).first().waitFor()
export const press = (page: Page, name: string) => then(page, () => seen(page.getByRole("button", { name, exact: true }).or(page.getByText(name, { exact: true }))).last().click())
export const click = (page: Page, one: Locator) => then(page, () => one.click())
/** Nobody types before there is somewhere to type. */
const ready = (page: Page) => page.waitForFunction(`(() => { const on = document.activeElement; return on && (on.matches("input, textarea") || on.isContentEditable || on.tagName === "IFRAME") })()`, undefined, { timeout: 5_000 }).catch(() => {})
export const type = (page: Page, text: string) => then(page, async () => { await ready(page); await page.keyboard.type(text, { delay: 5 }) })
export const key = (page: Page, name: string) => then(page, () => page.keyboard.press(name))
export const go = (page: Page, path: string) => then(page, () => page.goto(path, { waitUntil: "commit", timeout: 90_000 }))
export const again = (page: Page) => then(page, () => page.reload({ waitUntil: "commit", timeout: 90_000 }))
export const back = (page: Page) => then(page, () => page.goBack({ waitUntil: "commit" }))
export const menu = (page: Page, name: string | RegExp) => then(page, () => page.getByRole("link", { name, exact: typeof name === "string" }).first().click())
/** Folders whose English names the new program says in Swedish. */
const SAID: Record<string, string> = { Email: "E-post", Recruitment: "Rekrytering", "Sales clean-up": "Att städa", Setup: "Inställningar" }
export const heading = (page: Page, name: string) => seen(page.getByRole("button", { name, exact: true }).or(page.getByRole("button", { name: SAID[name] ?? name, exact: true }))).and(page.locator(":not([role=group] *)")).first()
export const folder = async (page: Page, name: string, item: string | RegExp) => {
  if (!(await page.getByRole("link", { name: item }).first().isVisible())) await click(page, heading(page, name))
  await menu(page, item)
}
export const tab = (page: Page, name: string) => then(page, () => page.getByRole("link", { name, exact: true }).last().click())

/** The invented company's records have ids that say what they are. */
export const id = (kind: string, n: number) => `0a0b0c0d-0000-4000-8${kind}-${String(n).padStart(12, "0")}`
export const COMPANY = "00c", PERSON = "00b", DEAL = "00d", TASK = "00a", APPLICATION = "011", LIST = "012"
export const open = async (page: Page, kind: string, of: string, n: number) => { await go(page, `/object/${kind}/${id(of, n)}`); await says(page, "Fält"); await rest(page) }

/** Opens a field by the value beside its name: in the side panel if there is one, or else on the page. */
export async function field(page: Page, label: string) {
  const wide = page.viewportSize()!.width, panel = new URL(page.url()).searchParams.has("panel")
  for (const name of await page.getByText(label, { exact: true }).or(page.getByText(renamed(label), { exact: true })).all()) {
    await name.scrollIntoViewIfNeeded().catch(() => {})
    const box = await name.boundingBox()
    if (!box || (panel ? box.x < wide - 400 : box.x > 400)) continue
    const y = box.y + box.height / 2
    await page.mouse.move(box.x + 60, y)
    await then(page, () => page.mouse.move(box.x + 125, y, { steps: 4 }))
    return then(page, () => page.mouse.click(box.x + 125, y))
  }
  throw new Error(`There is no field ${label}.`)
}
export const write = async (page: Page, label: string, text: string) => { await field(page, label); await page.keyboard.press("Control+A"); await type(page, text); await key(page, "Enter") }
export const pick = async (page: Page, label: string, option: string) => { await field(page, label); await type(page, option); await click(page, page.getByText(option, { exact: true }).last()) }
