#!/usr/bin/env bun
// Arranges the invented company as one is that has worked with Scope for years: forms of its own for what is new, pages with groups and tabs, lists
// with tests, boards with sums, a menu with folders and some odd records. A new Scope has none of it, so there nobody presses "New" as people do
// where they work.
//
//     ./start company -- stand/day/arranged.ts        for whoever looks at a Scope that stands. `hurry.ts` does it by itself
//
// What a company calls its own does not stand here, only what the program itself names.
type Fields = { fields: string[] | null; title?: string }
type Block = { type: string; title?: string; rest?: "more" | "shown"; groups?: Fields[]; more?: string[]; field?: string; looks?: "cards" | "table" | "editor"; only?: "phone" | "screen"; columns?: { field: string; width: number }[] }
export type Act = (name: string, input: object) => Promise<any>

const fields = (...groups: string[][]): Block => ({ type: "fields", title: "Fields", rest: "shown", groups: groups.map((fields, n) => ({ title: ["General", "Work", "System", "Stats"][n], fields })) })
const CALLED: Record<string, string> = { people: "Personer", deal_list: "Affärer", assignments: "Uppdrag", company: "Företag", contact: "Kontaktperson", owner: "Ansvarig", lists: "Listor", body: "Text", timeline: "Timeline", tasks: "Tasks", notes: "Notes", files: "Files", mail: "Emails" }
const linked = (field: string, looks: Block["looks"], ...columns: string[]): Block => ({ type: "field", title: CALLED[field], field, looks, ...(columns.length > 0 && { columns: columns.map((field, n) => ({ field, width: n ? 180 : 240 })) }) })
const tab = (type: string): Block => ({ type, title: CALLED[type] })
const DEALS = linked("deal_list", "table", "name", "stage", "amount", "closes", "owner"), REST = ["timeline", "tasks", "notes", "files", "mail"].map((one) => [tab(one)])
const text = (only: Block["only"]): Block => ({ ...linked("body", "editor"), only })

/** What the form for a new one asks for. */
const FORMS: Record<string, string[] | null> = {
  task: ["title", "body", "due", "state", "owner"],
  note: ["title", "body", "happened", "sort"],
  person: ["name", "email", "phone", "company", "title", "linkedin", "known_as", "competences", "subcontractor"],
  company: ["name", "domain", "address", "linkedin", "revenue", "owner", "parent", "customer", "sort", "technologies", "interests", "talks", "kleer_numbers"],
  deal: ["name", "company", "contact", "amount"],
  application: ["name", "stage", "review", "why_not", "person", "opening", "owner", "closed_on"],
  opening: ["name", "state", "company", "owner"],
  form: ["name", "source", "made_in", "sort", "state", "days", "deal_stage", "stage", "makes_people", "yes_field", "yes_words", "owner", "opening"],
  list: ["name"], listed: ["list", "person"], mailing: ["name"], dashboard: ["name"], entry: null,
}

/** The tabs of a page, each with its blocks. */
const PAGES: Record<string, Block[][]> = {
  company: [
    [fields(["domain", "owner", "customer"], ["interests", "talks"], ["invoiced_this_year", "invoiced_last_year", "invoiced_three_months", "trend", "last_invoice", "buys", "invoiced_via", "unpaid", "unpaid_count", "overdue", "overdue_count", "overdue_since", "pays_after"]), linked("people", "cards"), linked("deal_list", "cards")],
    [linked("people", "table", "name", "title", "email", "phone", "linkedin")], [tab("notes")], [DEALS], [linked("assignments", "table", "name", "role", "area", "via", "since", "state")], [tab("tasks")], [tab("timeline")], [tab("mail")], [tab("files")],
  ],
  person: [
    [fields(["email", "phone"], ["company", "title"], ["subcontractor", "interests", "blocked_at", "blocked_why", "last_ordered"]), linked("company", "cards"), linked("deal_list", "cards"), linked("lists", "cards")],
    [tab("notes")], [DEALS], [tab("timeline")], [tab("tasks")], [tab("files")], [tab("mail")],
  ],
  deal: [[fields(["amount", "closes"], ["company", "contact", "owner"], ["made_at", "made_by", "sort", "chance", "account", "stage", "weighted", "origin_owner", "latest"], ["invoiced_since_won", "months_since_won"]), linked("contact", "cards"), linked("company", "cards"), linked("owner", "cards")], ...REST],
  task: [[fields(["due", "state", "owner", "about"]), text("phone")], [text("screen")]],
  note: [[text("phone"), fields(["about", "sort"])], [text("screen")]],
}

const OPEN = { field: "stage", is: ["qualification", "meeting", "proposal", "negotiation"] }, MINE = { field: "owner", is: ["me"] }, UNDONE = { field: "state", not: ["done"] }
type View = { name: string; looks?: "table" | "board"; ask: { kind: string; where?: object; order?: string[] }; columns: string[]; groups?: object }
const VIEWS: View[] = [
  { name: "Mina uppgifter nu", ask: { kind: "task", where: { all: [MINE, UNDONE] }, order: ["due"] }, columns: ["title", "about", "due", "state"] },
  { name: "Mina försenade", ask: { kind: "task", where: { all: [{ field: "due", before: "now" }, MINE, UNDONE] }, order: ["due"] }, columns: ["title", "about", "due", "state", "owner", "origin"] },
  { name: "Mina efter status", ask: { kind: "task", where: MINE }, columns: ["title", "about", "made_by", "due", "owner", "body", "made_at"], groups: { by: "state", shown: ["todo", "doing", "done", null] } },
  { name: "Uppgifter efter status", looks: "board", ask: { kind: "task" }, columns: ["title", "state", "due", "owner", "made_at"], groups: { by: "state", shown: ["todo", "doing", "done"] } },
  { name: "Affärer i år", looks: "board", ask: { kind: "deal", where: { all: [{ field: "made_at", from: "-90d" }] } }, columns: ["name", "company", "owner", "amount", "weighted", "closes", "chance"], groups: { by: "stage", shown: ["qualification", "meeting", "proposal", "negotiation", "won", "lost", null], total: { field: "weighted", total: "sum" } } },
  { name: "Mina konsultaffärer nu", looks: "board", ask: { kind: "deal", where: { all: [{ field: "sort", is: ["consulting"] }, MINE] } }, columns: ["name", "company", "amount", "weighted", "closes"], groups: { by: "stage", shown: ["qualification", "meeting", "proposal", "negotiation", null], total: { field: "weighted", total: "sum" } } },
  { name: "Affärer efter sin dag", ask: { kind: "deal", where: { all: [OPEN, { field: "closes", before: "now" }] }, order: ["closes"] }, columns: ["name", "closes", "stage", "owner", "origin_owner", "company", "amount"] },
  { name: "Mina kontakter nu", ask: { kind: "person", where: { field: "responsible", is: ["me"] }, order: ["-latest"] }, columns: ["name", "company", "latest", "title", "email", "phone"] },
  { name: "Kollegor och andra", ask: { kind: "person", where: { any: [{ field: "email", has: "example" }, { field: "more_emails", has: "example" }] } }, columns: ["name", "email"] },
  { name: "Kunder utan ansvarig", ask: { kind: "company", where: { all: [{ field: "owner", empty: true }, { field: "parent", empty: true }] }, order: ["name"] }, columns: ["name", "domain", "owner"] },
  { name: "Sparade mejl", ask: { kind: "note", where: { field: "sort", is: ["email"] }, order: ["-happened"] }, columns: ["title", "happened", "direction", "sender", "about", "made_by"] },
]

/** What gathers over the years: nearly nothing filled in, very much, or no name to call it by. */
const odd = (made: (kind: string, set: object, id?: string) => object, companies: string[]) => {
  const note = crypto.randomUUID()
  return [
    ...["info", "faktura", "order"].map((one) => made("person", { email: `${one}@grown.example.test` })),
    made("company", { name: "Föreningen för Nätverk, Drift och Säkerhet i Norra Älvdalens Kommuner" }),
    made("deal", { name: "Något med nätverk?" }), made("deal", { name: "Licenser från utlandet", stage: null, amount: { amount: 12_000, currency: "USD" } }),
    made("task", { title: "Kolla upp" }),
    made("note", { body: "En lös tanke som inte handlar om någon." }),
    made("note", { sort: "email", body: "Hej!\n\nTack för senast. Vi hörs om offerten.\n\n".repeat(550) }, note), ...companies.map((target) => made("about", { item: note, target })),
  ]
}

/** Does it as somebody who may arrange pages. What is there already takes the new shape, and a list of this name is not made twice. */
export async function arrange(act: Act) {
  const { rows: pages } = await act("find", { kind: "page", fields: ["kind", "sort"], limit: 1_000 }), { rows: views } = await act("find", { kind: "view", fields: ["name"], limit: 1_000 }), { rows: entries } = await act("find", { kind: "entry", fields: ["name"], limit: 1_000 })
  const made = (kind: string, set: object, id = crypto.randomUUID()) => ({ kind, id, make: true, set })
  const changes: object[] = []
  const page = (sort: string, kind: string, tabs: { title: string; blocks: Block[] }[]) => {
    const layout = { tabs: tabs.map((one) => ({ id: crypto.randomUUID(), title: one.title, blocks: one.blocks.map((block) => ({ id: crypto.randomUUID(), ...block })) })) }
    const there = pages.find((one: any) => one.sort === sort && one.kind === kind)
    changes.push(there ? { kind: "page", id: there.id, set: { layout } } : made("page", { sort, kind, layout }))
  }
  for (const [kind, asked] of Object.entries(FORMS)) page("form", kind, [{ title: "New", blocks: [{ type: "fields", rest: "more", groups: [{ fields: asked }] }] }])
  for (const [kind, tabs] of Object.entries(PAGES)) page("record", kind, tabs.map((blocks, n) => ({ title: n ? blocks[0].title! : "Home", blocks })))
  const folder = crypto.randomUUID()
  if (!entries.some((one: any) => one.name === "Vardag")) {
    const { rows: companies } = await act("find", { kind: "company", fields: [], limit: 7 })
    changes.push(made("entry", { name: "Vardag", place: 50 }, folder), ...odd(made, companies.map(({ id }: { id: string }) => id)))
  }
  for (const [place, { name, looks = "table", ask, columns, groups }] of VIEWS.entries()) {
    if (views.some((one: any) => one.name === name)) continue
    const id = crypto.randomUUID()
    changes.push(made("view", { name, looks, ask, columns: columns.map((field) => ({ field, width: 180 })), groups: groups ?? null, place: 50 + place }, id), made("entry", { target: id, folder, place }))
  }
  await act("change", { changes })
}

/** Does it in the Scope that `start` has, as its administrator. */
export async function grow() {
  const [cookie] = (await fetch(`${process.env.CONTROL}/in?pass=start-admin&to=/`, { redirect: "manual" })).headers.getSetCookie().map((one) => one.split(";")[0])
  await arrange(async (name, input) => {
    const answer = await fetch(`${process.env.SCREENS}/do`, { method: "POST", headers: { cookie, origin: process.env.SCREENS!, "content-type": "application/json" }, body: JSON.stringify({ id: crypto.randomUUID(), steps: [{ do: name, with: input }] }) })
    if (!answer.ok) throw new Error(await answer.text())
    return ((await answer.json()) as any).answers[0]
  })
}

if (import.meta.main) {
  await grow()
  console.log("The company is arranged as one that has worked with Scope for years.")
}
