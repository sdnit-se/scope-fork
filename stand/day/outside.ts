// What the old program could not be asked on a machine of its own, since it reaches outside: here `stand` is Google, the mail server, Kleer and
// the rest. There is nothing to hold these against, so each says itself what must be true when it is done.
import { click, COMPANY, field, go, id, open, PERSON, press, rest, says, tab, then, type } from "./hands.ts"
import type { Step } from "./steps.ts"

const must = (holds: unknown, sentence: string) => { if (!holds) throw new Error(sentence) }

export const outside: Step[] = [
  ["seller", "connects their own Gmail", "gmail", async ({ page }) => {
    for (const what of [/^Gmail \(läsa/, /^Gmail \(skicka/]) {
      await go(page, "/settings/app-preferences")
      const line = page.getByRole("group", { name: what }).or(page.getByRole("region", { name: what })).or(page.getByRole("article", { name: what }))
      await click(page, line.getByRole("button").first())
      // Google shows the choice of account, and what is asked for.
      await click(page, page.getByRole("button", { name: /seller@scope\.example\.test/ }).or(page.getByText("seller@scope.example.test")).first())
      await page.waitForURL(/\/settings\/app-preferences/)
      await rest(page)
    }
    await says(page, "seller@scope.example.test")
  }],
  ["seller", "writes a mail to a customer", "mail", async ({ page, world }) => {
    await open(page, "person", PERSON, 200)
    await press(page, "Skicka mejl")
    await page.getByLabel("Ämne").fill("Offert på nätverksdrift")
    await click(page, page.locator("[contenteditable=true]").last())
    await type(page, "Här kommer offerten som vi talade om.")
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
    await page.getByPlaceholder(/Sök/).last().fill("boat")
    await page.keyboard.press("Enter")
    await rest(page)
    await click(page, page.getByRole("button", { name: /^Välj mejlet: The boat/ }).first())
    await press(page, "Läs mejlet")
    await press(page, "Spara mejlet")
    await says(page, /^Sparat ✓/)
    await open(page, "company", COMPANY, 3)
    await tab(page, "Anteckningar")
    await says(page, "The boat")
  }],
  ["seller", "and a colleague change the same amount at the same time, and one is told", "front-records", async ({ page, as }) => {
    const colleague = await as("colleague"), deal = id("00d", 9)
    for (const one of [page, colleague]) { await go(one, `/object/opportunity/${deal}`); await says(one, "Fält"); await field(one, "Belopp"); await one.keyboard.press("Control+A") }
    await type(page, "410000")
    await type(colleague, "420000")
    await then(page, () => page.keyboard.press("Enter"))
    await then(colleague, () => colleague.keyboard.press("Enter"))
    await says(colleague, "SEK 410k")
    await says(colleague, /ändra|hann före|någon annan/i)
  }],
]
