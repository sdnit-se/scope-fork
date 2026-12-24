// What the old program could not be asked on a machine of its own, since it reaches outside: here `stand` is Google, the mail server, Kleer and
// the rest. There is nothing to hold these against, so each says itself what must be true when it is done.
import { createHmac } from "node:crypto"
import type { Page } from "playwright-core"
import { click, COMPANY, field, go, id, open, PERSON, press, rest, says, tab, then, type, wait } from "./hands.ts"
import type { Step } from "./steps.ts"

const must = (holds: unknown, sentence: string) => { if (!holds) throw new Error(sentence) }

/** What an authenticator app shows for a secret. */
function digits(secret: string, now = Date.now()) {
  const bits = [...secret.replace(/[\s=]/g, "").toUpperCase()].map((one) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(one).toString(2).padStart(5, "0")).join("")
  const step = Buffer.alloc(8); step.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)))
  const mark = createHmac("sha1", Buffer.from(bits.match(/.{8}/g)!.map((one) => parseInt(one, 2)))).update(step).digest(), at = mark[19] & 15
  return String((mark.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0")
}

/** Google shows the choice of account, whoever was there last. */
const chooses = async (page: Page, email: string) => { await page.waitForURL(/accounts\.google\.com/); await click(page, page.getByRole("button", { name: email }).or(page.getByText(email)).first()) }

export const outside: Step[] = [
  ["colleague", "signs in with Google, and from then on with a code from their phone", "signin", async ({ stranger }) => {
    const page = await stranger(), secret = async () => page.evaluate(() => navigator.clipboard.readText())
    await go(page, "/")
    await click(page, page.getByRole("button", { name: /Google/ }))
    await chooses(page, "colleague@scope.example.test")
    await page.getByRole("link", { name: /^Inkorg/ }).waitFor()
    await go(page, "/settings/profile")
    await press(page, "Koppla en app")
    await click(page, page.getByRole("button", { name: /Kopiera|Copy/ }).last())
    const key = await secret()
    must(/^[A-Z2-7 ]{16,}$/.test(key), "There is no key to copy.")
    await type(page, digits(key))
    await rest(page)
    await go(page, "/settings/profile")
    await press(page, "Logga ut")
    await click(page, page.getByRole("button", { name: /Google/ }))
    await chooses(page, "colleague@scope.example.test")
    // Each code works once, so this is the one after.
    await type(page, digits(key, Date.now() + 30_000))
    await page.getByRole("link", { name: /^Inkorg/ }).waitFor()
    return page
  }],
  ["seller", "connects their own Gmail", "gmail", async ({ page }) => {
    for (const what of [/^Gmail \(läsa/, /^Gmail \(skicka/]) {
      await go(page, "/settings/app-preferences")
      const line = page.getByRole("group", { name: what }).or(page.getByRole("region", { name: what })).or(page.getByRole("article", { name: what }))
      await click(page, line.getByRole("button").first())
      // Google shows the choice of account, and what is asked for.
      await chooses(page, "seller@scope.example.test")
      await page.waitForURL(/\/settings\/app-preferences/)
      await rest(page)
    }
    await says(page, "seller@scope.example.test")
  }],
  ["seller", "writes a mail to a customer", "mail", async ({ page, world }) => {
    await open(page, "person", PERSON, 200)
    await press(page, "Skicka mejl")
    await page.getByLabel("Ämne").fill("Offert på nätverksdrift")
    await page.getByLabel("Text", { exact: true }).fill("Här kommer offerten som vi talade om.")
    await press(page, "Granska")
    await press(page, "Skicka nu")
    await says(page, "Skickat ✓")
    const sent = await world("asked?to=messages/send")
    must(sent.length === 1, `Gmail was asked to send ${sent.length} times.`)
    await open(page, "person", PERSON, 200)
    await tab(page, "Anteckningar")
    await says(page, "Offert på nätverksdrift")
  }],
  ["seller", "keeps a mail from their Gmail on a customer", "mail", async ({ page }) => {
    await open(page, "company", COMPANY, 3)
    await press(page, "Logga mejl")
    await page.getByPlaceholder(/newer_than/).fill("boat")
    await press(page, "Sök")
    await click(page, page.getByRole("button", { name: /^Välj mejlet: The boat/ }).first())
    await press(page, "Spara mejlet")
    await says(page, /^Sparat ✓/)
    await open(page, "company", COMPANY, 3)
    await tab(page, "Anteckningar")
    await says(page, "The boat")
  }],
  ["marketer", "sends a mail to many, and each gets one", "mailings", async ({ page, world, asks }) => {
    await asks("mailings.turn", { to: "on" })
    await go(page, "/shebang/mail")
    await click(page, page.getByRole("listitem").filter({ hasText: "Nyhetsbrev i januari" }).getByRole("link").first())
    await click(page, page.getByRole("button", { name: "Granska och skicka" }).or(page.getByRole("link", { name: "Granska och skicka" })).first())
    await click(page, page.getByRole("button", { name: /^Skicka till/ }).last())
    await press(page, "Ja, skicka nu")
    let letters: { to: string[] }[] = []
    for (const since = Date.now(); letters.length < 45 && Date.now() - since < 60_000; await wait(1_000)) letters = await world("letters")
    const to = letters.map((one) => String(one.to))
    must(to.length >= 40, `Only ${to.length} letters came to the mail server.`)
    must(new Set(to).size === to.length, "Somebody got it twice.")
  }],
  ["seller", "and a colleague change the same amount at the same time, and one is told", "front-records", async ({ page, as }) => {
    const colleague = await as("colleague"), deal = id("00d", 9)
    for (const one of [page, colleague]) { await go(one, `/object/opportunity/${deal}`); await says(one, "Fält"); await field(one, "Belopp"); await one.keyboard.press("Control+A") }
    await type(page, "410000")
    await type(colleague, "420000")
    await then(page, () => page.keyboard.press("Enter"))
    await then(colleague, () => colleague.keyboard.press("Enter"))
    const told = async () => (await colleague.getByRole("region", { name: "Aviseringar" }).allInnerTexts()).join(" ").trim()
    for (const since = Date.now(); !(await told()) && Date.now() - since < 5_000; ) await wait(100)
    const sentence = await told()
    await says(colleague, "SEK 410k")
    must(sentence, "Nobody tells the one who was second.")
    return colleague
  }],
  ["admin", "finds in the morning what the bookkeeping says", "kleer", async ({ as, asks, later, world }) => {
    const { kleer } = await Bun.file(`${import.meta.dir}/../world.json`).json(), [invoice] = kleer.invoices, now = new Date()
    // Our company 3 is customer 5003 there. It is invoiced 37 500 kronor today, in öre as Kleer writes it.
    await world("kleer", { ...kleer, clients: [{ id: 5003, name: "Stenvik Energi AB", orgno: "" }], invoices: [{ ...invoice, "invoice-date": now.toISOString().slice(0, 10), amount: 3_750_000, remaining: 3_750_000, "client-ref": { id: 5003 }, rows: { rows: [{ ...invoice.rows.rows[0], quantity: 10, price: 375_000 }] } }] })
    const morning = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 6)
    await later(morning.getTime() - now.getTime())
    const invoiced = async () => (await asks("find", { kind: "company", fields: ["invoiced_this_year", "last_invoice"], where: { field: "id", is: id(COMPANY, 3) } })).rows[0]?.invoiced_this_year?.amount
    for (const since = Date.now(); Date.now() - since < 60_000 && Number(await invoiced()) !== 37_500; ) await wait(2_000)
    must(Number(await invoiced()) === 37_500, `The customer has ${await invoiced()} invoiced this year, and not 37500.`)
    // The administrator has signed out by now, and it is the seller who wants to know.
    const page = await as("seller")
    await open(page, "company", COMPANY, 3)
    await says(page, "SEK 37.5k")
    return page
  }],
  ["seller", "finds what was put off when its day has come", "inbox", async ({ as, later }) => {
    // It was set aside until next Monday.
    const now = new Date(), days = (8 - now.getDay()) % 7 || 7, monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 9)
    await later(monday.getTime() - now.getTime())
    const page = await as("seller")
    await go(page, "/inbox")
    await says(page, "Ring upp Norrsken Energi")
    return page
  }],
]
