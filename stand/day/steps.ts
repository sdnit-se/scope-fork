// The day: what a seller, a colleague, a recruiter, a marketer and an administrator do, one after another, in the invented company. A step is
// who does it, what it is, the part of Scope that it leans on, and how. It runs in the old program and in the new one with the same words.
import type { Page } from "playwright-core"
import { again, APPLICATION, back, click, COMPANY, DEAL, field, folder, go, key, LIST, menu, open, PERSON, pick, press, rest, says, tab, TASK, then, type, write } from "./hands.ts"

export type Who = "seller" | "colleague" | "recruiter" | "marketer" | "admin"
/** `phone` is the same colleague on a telephone, 390 pixels wide, `stranger` is a browser that nobody has signed in to, `later` moves the clock on by so many milliseconds, `visits` is a visitor who fills in the form on the website, `asks` has an operation done as whoever it is, and `world` asks
 * and tells what stands at the top of stand/control.blood. */
export interface Here { page: Page; as: (who: Who) => Promise<Page>; phone: () => Promise<Page>; stranger: () => Promise<Page>; later: (ms: number) => Promise<void>; old: boolean; visits: (body: object) => Promise<void>; world: (what: string, body?: unknown) => Promise<any>; asks: (what: string, input?: unknown) => Promise<any> }
/** What is looked at when it is done is the page of whoever did it, or the one that `how` gives back. */
export type Step = [who: Who, what: string, part: string, how: (here: Here) => Promise<Page | void>]

export const steps: Step[] = [
  ["seller", "reads the inbox and puts something off", "inbox", async ({ page }) => {
    await menu(page, /^Inkorg/)
    await click(page, page.getByText("Ring upp Norrsken Energi").first())
    await then(page, () => page.getByRole("combobox", { name: "Pausa" }).selectOption({ label: "Nästa måndag" }))
    await click(page, page.getByText("Konsult på plats Solgården").first())
    await press(page, "Avfärda")
  }],
  ["seller", "handles what came in from the website", "forms", async ({ page }) => {
    await menu(page, "Formulär")
    await click(page, page.getByText("Hanna Kvist").first())
    await press(page, "Skapa affär")
    await menu(page, "Formulär")
    await click(page, page.getByText("Greta Klint").first())
    await press(page, "Markera klar")
    await click(page, page.getByText("Sixten Klint").first())
    await press(page, "Avfärda som spam")
  }],
  ["seller", "reads the customer list", "lists", async ({ page }) => {
    await menu(page, /^Kunder( ·|$)/)
    await says(page, "Björkudden Bygg AB")
    await page.mouse.move(700, 500)
    await then(page, () => page.mouse.wheel(0, 3000))
    await then(page, () => page.getByPlaceholder("Sök").last().fill("stenvik"))
    await says(page, "Stenvik Energi AB")
  }],
  ["seller", "opens a customer and reads every tab", "record-page", async ({ page }) => {
    await open(page, "company", COMPANY, 3)
    for (const name of ["Anteckningar", "Affärer", "Konsulter", "Uppgifter", "Tidslinje", "Filer", "Kontakter"]) await tab(page, name)
  }],
  ["seller", "adds a contact to a customer", "customers", async ({ page }) => {
    await open(page, "company", COMPANY, 3)
    await click(page, page.getByText("Lägg till ny").filter({ visible: true }).first())
    await type(page, "Nora")
    await page.keyboard.press("Tab")
    await type(page, "Nykund")
    await key(page, "Enter")
    await write(page, "Befattning", "Inköpschef")
    await write(page, "E-post", "nora.nykund@stenvik-energi.example.test")
    await again(page)
    await says(page, "Inköpschef")
  }],
  ["seller", "writes a note after a call", "activity", async ({ page }) => {
    await open(page, "company", COMPANY, 3)
    await tab(page, "Anteckningar")
    await click(page, page.getByText("Samtal", { exact: true }).first())
    await click(page, page.getByText("Skriv en anteckning").or(page.getByPlaceholder("Skriv en anteckning")).first())
    await type(page, "Nora vill ha offert på nätverksdrift före jul.")
    await press(page, "Spara")
    await says(page, "Nora vill ha offert på nätverksdrift före jul.")
  }],
  ["seller", "makes a deal of it", "customers", async ({ page, old }) => {
    await open(page, "company", COMPANY, 3)
    await tab(page, "Affärer")
    await click(page, page.getByText("Lägg till ny").filter({ visible: true }).first())
    await type(page, "Nätverksdrift 2027")
    await key(page, "Enter")
    await write(page, "Belopp", "240000")
    await says(page, old ? "$240k" : "SEK 240k")
  }],
  ["seller", "moves a deal on the board", "boards", async ({ page }) => {
    await menu(page, /^Affärer( ·|$)/)
    const card = page.getByText("Molnflytt Stenvik").first()
    await card.waitFor()
    const from = (await card.boundingBox())!, to = (await page.getByText("Offert", { exact: true }).first().boundingBox())!
    await page.mouse.move(from.x + 20, from.y + 8)
    await page.mouse.down()
    await page.mouse.move(from.x + 60, from.y + 30, { steps: 8 })
    await then(page, () => page.mouse.move(to.x + 60, from.y + 20, { steps: 20 }))
    await then(page, () => page.mouse.up())
  }],
  ["seller", "wins a deal", "customers", async ({ page }) => {
    await open(page, "opportunity", DEAL, 3)
    await pick(page, "Säljsteg", "Vunnen")
    await says(page, "Vunnen")
  }],
  ["seller", "sees a colleague change a deal as it happens", "front-records", async ({ page, as }) => {
    const colleague = await as("colleague")
    await open(page, "opportunity", DEAL, 7)
    await open(colleague, "opportunity", DEAL, 7)
    await write(colleague, "Belopp", "777000")
    await says(page, "SEK 777k")
  }],
  ["seller", "plans a task", "activity", async ({ page, old }) => {
    await menu(page, /^Mina uppgifter( ·|$)/)
    await click(page, page.getByRole("button", { name: /^Skapa/ }).last())
    await type(page, "Skicka offerten till Nora")
    await key(page, "Enter")
    await says(page, "Skicka offerten till Nora")
    // What is begun from a list opens on the whole page here, and Back leads to the list.
    await (old ? key(page, "Escape") : back(page))
  }],
  ["seller", "finishes a task", "activity", async ({ page, old }) => {
    await open(page, "task", TASK, 6)
    await pick(page, "Status", old ? "Done" : "Klar")
    await says(page, old ? "Done" : "Klar")
  }],
  ["seller", "deletes a task by mistake and takes it back", "many", async ({ page, old }) => {
    await open(page, "task", TASK, 9)
    await press(page, "Kommandomeny")
    await click(page, page.getByText(/^(Radera|Ta bort$)/).last())
    const back = page.getByText(/^Återställ/).last()
    // Now and then the old page goes on showing the task as if nothing had happened, until it is loaded again.
    await back.waitFor({ timeout: 8000 }).catch((e) => { if (!old) throw e; return again(page) })
    await click(page, back)
  }],
  ["seller", "corrects what a person does", "record-page", async ({ page }) => {
    await open(page, "person", PERSON, 200)
    await write(page, "Befattning", "Driftchef")
    await says(page, "Driftchef")
  }],
  ["seller", "stops automatic mail to a person", "audience", async ({ page }) => {
    await open(page, "person", PERSON, 300)
    await press(page, "Blockera utskick")
    await page.getByLabel("Anledning (valfritt)").fill("Bad om det i telefon.")
    await press(page, "Blockera automatiska utskick")
    await says(page, /automatiska utskick är blockerade|blockerad sedan|Tillåt/)
  }],
  ["seller", "finds a person by name", "menu", async ({ page, old }) => {
    await click(page, page.getByRole("button", { name: "Sök", exact: true }).first())
    await type(page, "Nora Nykund")
    await click(page, page.getByText("Nora Nykund").last())
    if (!old) await says(page, "Fält")
  }],
  ["seller", "keeps a customer as a favourite", "menu", async ({ page }) => {
    await open(page, "company", COMPANY, 6)
    await press(page, "Lägg till i favoriter")
  }],
  ["seller", "files a contract", "files", async ({ page }) => {
    await open(page, "company", COMPANY, 6)
    await tab(page, "Filer")
    const chooser = page.waitForEvent("filechooser")
    await press(page, "Lägg till fil")
    await (await chooser).setFiles({ name: "Avtal.txt", mimeType: "text/plain", buffer: Buffer.from("Ett påhittat avtal.") })
    await says(page, "Avtal")
  }],
  ["seller", "takes a list home as a file", "import-export", async ({ page }) => {
    await menu(page, /^Mina uppgifter( ·|$)/)
    await key(page, "Control+k")
    const download = page.waitForEvent("download")
    await click(page, page.getByText(/^Exportera( vy)?$/).last())
    await (await download).cancel()
  }],
  ["seller", "brings people in from a file", "import-export", async ({ page, old }) => {
    await go(page, "/objects/people")
    await press(page, "Kommandomeny")
    await click(page, page.getByRole("button", { name: /^Importera( Personer)?$/ }).last())
    const chooser = page.waitForEvent("filechooser")
    await click(page, page.getByLabel("Välj en fil").or(page.getByRole("button", { name: "Välj fil", exact: true })).first())
    const text = "Förnamn,Efternamn,E-post,Befattning\nDisa,Inläst,disa@inlast.example.test,Inköpare\nEgil,Inläst,egil@inlast.example.test,VD\n"
    await then(page, async () => (await chooser).setFiles({ name: "kontakter.csv", mimeType: "text/csv", buffer: Buffer.from(text) }))
    if (old) {
      await click(page, page.getByRole("button", { name: "Välj kolumn..." }))
      await type(page, "E-post")
      await click(page, page.getByRole("button", { name: /^E-post . Primär E-post/ }))
      await press(page, "Nästa steg")
      await press(page, "Bekräfta")
    } else {
      // Every heading finds its field by itself.
      await press(page, "Nästa")
      await press(page, "Nästa")
      await press(page, "Spara 2 rader")
      await press(page, "Stäng")
    }
    await click(page, page.getByRole("button", { name: "Sök", exact: true }).first())
    await type(page, "Disa Inläst")
    await click(page, page.getByText("Disa Inläst").last())
    if (!old) await says(page, "Fält")
  }],
  ["seller", "makes one of two people who are the same", "many", async ({ page, old }) => {
    await go(page, "/objects/people")
    await press(page, "Välj")
    for (const name of ["Lars Backlund", "Sixten Björk"]) await click(page, page.locator(`xpath=(//a[contains(., "${name}")]/ancestor::*[.//*[@role="checkbox" or @type="checkbox"]])[last()]//*[@role="checkbox" or @type="checkbox"]`).first())
    await press(page, "Kommandomeny")
    await click(page, page.getByRole("button", { name: /^(Slå ihop Personer|Sammanfoga poster)$/ }).last())
    if (old) await press(page, "Sammanfoga")
    else {
      await says(page, /^Vilken blir kvar/)
      await click(page, page.getByRole("radio", { name: /Lars Backlund/ }).or(page.getByLabel(/Lars Backlund/)).last())
      await click(page, page.getByRole("button", { name: /^(Slå samman|Sammanfoga)/ }).last())
    }
    await go(page, "/objects/people")
    await says(page, "Lars Backlund")
  }],
  ["seller", "and a colleague change the same deal at the same time", "front-records", async ({ page, as }) => {
    const colleague = await as("colleague")
    await Promise.all([page, colleague].map((one) => open(one, "opportunity", DEAL, 8)))
    // Each has the field of their own open before the other has saved anything.
    await field(page, "Belopp")
    await field(colleague, "Win probability")
    await page.keyboard.press("Control+A")
    await type(page, "310000")
    await type(colleague, "0.5")
    await key(page, "Enter")
    await key(colleague, "Enter")
    await says(colleague, "SEK 310k")
    await says(page, "SEK 310k")
  }],
  ["seller", "reads the customer list on a phone", "lists", async ({ phone }) => {
    const page = await phone()
    await go(page, "/objects/companies")
    await says(page, "Björkudden Bygg AB")
    return page
  }],
  ["seller", "opens a customer on a phone and writes a note", "record-page", async ({ phone }) => {
    const page = await phone()
    await open(page, "company", COMPANY, 7)
    await tab(page, "Anteckningar")
    await click(page, page.getByText("Skriv en anteckning").or(page.getByPlaceholder("Skriv en anteckning")).first())
    await type(page, "Skrivet på väg till bilen.")
    await press(page, "Spara")
    await says(page, "Skrivet på väg till bilen.")
    return page
  }],
  ["seller", "reads the overview", "dashboards", async ({ page }) => {
    await menu(page, /^Översikt( ·|$)/)
    for (const name of ["Teamet", "Statistik", "Fakturering", "Senaste"]) await tab(page, name)
  }],
  ["seller", "sees what a visitor has just written on the website", "intake", async ({ page, visits }) => {
    await visits({
      submissionId: "a-visit-today", occurredAt: new Date(Date.now() - 60_000).toISOString(), pageUrl: "https://www.scope.example.test/contact",
      fields: { email: "vera.visit@besok.example.test", firstname: "Vera", lastname: "Visit", company: "Besöket AB", message: "Kan ni ringa mig?" },
    })
    await menu(page, "Formulär")
    await says(page, "Vera Visit")
  }],
  ["recruiter", "reads jobs and applications", "recruitment", async ({ page }) => {
    await folder(page, "Recruitment", /^(Jobs|Tjänster)$/)
    await folder(page, "Recruitment", /^(Applications|Jobbansökningar)$/)
  }],
  ["recruiter", "takes an applicant to the next interview", "recruitment", async ({ page }) => {
    await open(page, "jobApplication", APPLICATION, 1)
    await pick(page, "Stadium", "Intervju 2")
    await says(page, "Intervju 2")
  }],
  ["recruiter", "says no to an applicant", "recruitment", async ({ page }) => {
    await open(page, "jobApplication", APPLICATION, 2)
    await pick(page, "Stadium", "Förlorad")
    await pick(page, "Varför nej?", "Passar inte")
    await says(page, "Passar inte")
  }],
  ["recruiter", "is refused an ordinary note about an applicant", "recruitment", async ({ page, old }) => {
    await open(page, "jobApplication", APPLICATION, 1)
    await tab(page, "Anteckningar")
    await says(page, "Inga anteckningar")
    // The old program lets them press, and refuses then.
    if (old) await press(page, "Ny anteckning"), await says(page, "Användaren har inte behörighet.")
  }],
  ["recruiter", "is refused the deals", "colleagues", async ({ page }) => { await go(page, "/objects/opportunities") }],
  ["marketer", "reads a list", "audience", async ({ page }) => {
    await folder(page, "Email", /^(All audiences|Alla målgrupper)/)
    await open(page, "messageList", LIST, 0)
  }],
  ["marketer", "starts a list", "audience", async ({ page, old }) => {
    await folder(page, "Email", /^(All audiences|Alla målgrupper)/)
    await click(page, page.getByRole("button", { name: /^Skapa/ }).last())
    await type(page, "Vårens frukostmöte")
    await key(page, "Enter")
    await says(page, "Vårens frukostmöte")
    if (!old) await back(page)
  }],
  ["marketer", "writes a newsletter", "designer", async ({ page, old }) => {
    await go(page, "/shebang/mail")
    const mail = old ? page.frameLocator("iframe") : page
    await click(page, mail.getByRole("link", { name: "Nytt mejl" }).first())
    await mail.getByRole("heading", { name: "Välj hur mejlet ska se ut" }).waitFor()
    await click(page, mail.getByText("Nyhetsbrev 2026"))
    await mail.getByLabel("Mejlets namn").fill("Nyhetsbrev i januari")
    await mail.getByLabel("Ämne").fill("Gott nytt år")
    await click(page, mail.getByRole("textbox", { name: "Skriv en rubrik" }).last())
    await type(page, "Ett nytt år med nya nät")
    await mail.getByRole("status").filter({ hasText: "Sparat" }).waitFor()
    await click(page, mail.getByRole("button", { name: "Mottagare" }).first())
    // Lists beyond the first few stand behind this.
    if (await mail.getByText("Fler listor").isVisible()) await click(page, mail.getByText("Fler listor"))
    await click(page, mail.getByText("Nyhetsbrev", { exact: true }).first())
    await mail.getByText("Vilka som är med (45)").waitFor()
    await click(page, mail.getByText("Utskick till företagskontakter"))
  }],
  ["marketer", "puts a mail in the archive", "designer", async ({ page, old }) => {
    await go(page, "/shebang/mail")
    const mail = old ? page.frameLocator("iframe") : page
    await click(page, mail.getByRole("listitem").filter({ hasText: "Personligt brev: exempel" }).getByRole("button", { name: "Arkivera" }))
    await click(page, mail.getByRole("tab", { name: "Arkiv" }))
    await mail.getByText("Personligt brev: exempel").first().waitFor()
  }],
  ["marketer", "reads the news", "news", async ({ page, old }) => {
    await menu(page, "Nyheter")
    await (old ? page.frameLocator("iframe").getByRole("heading") : page.getByText("Inget är nytt ännu.").or(page.locator("section > time"))).first().waitFor()
  }],
  ["admin", "reads who works here", "colleagues", async ({ page }) => {
    await go(page, "/settings/members")
    await says(page, "Sigge Säljare")
    await click(page, page.getByRole("link", { name: "Roller" }))
    await says(page, "Ägare")
  }],
  ["admin", "adds a field to customers", "shape", async ({ page }) => {
    await go(page, "/settings/objects/companies/new-field/configure?fieldType=TEXT")
    await page.getByPlaceholder("Anställda").fill("Kundnummer")
    await press(page, "Spara")
    await page.waitForURL(/objects\/companies(#.*)?$/)
    await rest(page)
  }],
  ["admin", "makes a key for a program", "agents", async ({ page, old }) => {
    await go(page, old ? "/settings/developers/apis/new" : "/settings/developers")
    if (old) return void (await page.getByPlaceholder("T.ex. bakre kontor integration").fill("Bokföringen"), await press(page, "Spara"))
    await press(page, "API-nycklar")
    await page.getByLabel("Vad den är till för").fill("Bokföringen")
    await page.getByLabel("Roll", { exact: true }).last().selectOption({ label: "Admin" })
    await press(page, "Skapa API-nyckel")
    await says(page, /^Nyckeln för Bokföringen/)
  }],
  ["admin", "reads who may do what", "colleagues", async ({ page, old }) => {
    await go(page, "/")
    await folder(page, "Setup", "Åtkomst")
    await (old ? page.frameLocator("iframe") : page).getByRole("heading").first().waitFor()
  }],
  ["admin", "signs out", "signin", async ({ page, old }) => {
    await go(page, "/settings/profile")
    await press(page, "Logga ut")
    await (old ? page.getByPlaceholder("E-post") : page.getByText(/Google/).first()).waitFor()
  }],
]
