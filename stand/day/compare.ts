// What counts as a difference between two programs that somebody did the same thing in: what the page says, and what is stored. Ids and moments
// that came during the run differ by themselves and do not count, as long as they are used in the same way.

const SPAN = String.raw`(?:(?:ungefär|nästan|över|mindre än) )*\S+ (?:sekund|minut|timm|dag|veck|månad|år)\S*`
const FROM_NOW = new RegExp(String.raw`(?<=^|[\s"])(?:(?:för )?${SPAN} sedan|om ${SPAN}|i (?:förrgår|går|dag|morgon|övermorgon))(?=$|[\s",])`, "gim")
const ZONE = "Europe/Stockholm"
const ID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g

/** The page's words without how long ago something was, and without the time of the run. */
export function timeless(screen: string, began: number) {
  let text = screen.replace(FROM_NOW, "nu")
    // Lists that the old program drew before the Swedish words had loaded have their months in English.
    .replace(/(\d{4}) ([A-Z][a-z]{2}) (?=\d)/g, (_, year, month) => `${year} ${new Date(`${month} 1 2026`).toLocaleString("sv-SE", { month: "short" })} `)
  for (let t = began - 60_000; t < Date.now() + 60_000; t += 60_000) {
    const at = new Date(t), [day, clock] = at.toLocaleString("sv-SE", { timeZone: ZONE }).split(" "), month = at.toLocaleString("sv-SE", { timeZone: ZONE, month: "short" })
    text = text.replace(new RegExp(`${day} ${clock.slice(0, 5)}(:\\d\\d)?`, "g"), "nu").replaceAll(`${day.slice(0, 4)} ${month} ${Number(day.slice(8))} ${clock.slice(0, 5)}`, "nu")
  }
  return text
}

/** Differences that are meant, with the reason. Each fits a line as `screens` and `stored` write it. */
export const MEANT: [line: RegExp, why: string][] = [
  [/^\+ - (button|text:) "?(Lägg till kolumn|Beräkna)"?$/, "One list took the place of two, and does everywhere what one of them did"],
  [/^\+ - button "Sortera .* (stigande|fallande)"$/, "The heading of a column says aloud what pressing it does"],
  [/^\+ - region "Aviseringar"$/, "The place where notices come is there before the first one"],
  [/Webbformulären är tillfälligt otillgängliga/, "The old program's forms were not up yet when that page was recorded"],
  [/[Ll]ösenord/, "Nobody has a password here"],
  [/Senast aktiv nu/, "Each run has browsers of its own"],
  [/^- - button "Skicka e-post"$/, "Skicka mejl beside it does the same, from the colleague's own Gmail"],
  [/^[-+] - button "Skapa [^"]*": Skapa$/, "The button says Skapa on both, and only what is read aloud differs"],
]
/** Pages that the record says nothing of use about. */
export const UNKNOWN: [page: RegExp, why: string][] = [[/at \/settings\/mail-sorting$/, "The old program's sorter was not set up where the record was made"]]
const counts = (line: string) => !MEANT.some(([meant]) => meant.test(line))

/** The menu stands beside every page and is looked at by itself, but for the number at the inbox where both show one. */
const MENU_ENDS = "Ändra storlek på navigeringspanelen", waiting = (screen: string) => /link "Inkorg (\d+)"/.exec(screen)?.[1]
function without_menu(all: string[]) {
  const both = all.every(waiting)
  return all.map((one) => { const lines = one.split("\n"), end = lines.findIndex((line) => line.includes(MENU_ENDS)); return [...(both ? [`- in the inbox: ${waiting(one)}`] : []), ...lines.slice(end + 1)].join("\n") })
}

/** What the new program calls the kinds of record in an address. The old names go on leading there. */
const KINDS: Record<string, string> = { opportunity: "deal", opportunities: "deals", jobApplication: "application", jobApplications: "applications", recruitingJob: "opening", recruitingJobs: "openings", messageList: "list", messageLists: "lists", websiteForm: "form", websiteForms: "forms" }

/** What the old program had an English word for, or one that said less than it could, and what people read here. */
const RENAMED: [old: string, now: string][] = [
  ["Affärsmöjligheter", "Affärer"], ["Affärsmöjlighet", "Affär"], ["Engagement type", "Typ av affär"], ["Win probability", "Sannolikhet"], ["Weighted amount (SEK)", "Viktat belopp"], ["Master account", "Huvudbolag"],
  ["HubSpot owner", "Ägare före importen"], ["HubSpot ID", "Id före importen"], ["Activity type", "Typ"], ["Occurred at", "Inträffade"], ["Technologies", "Tekniker"], ["Skills (konsult)", "Färdigheter"], ["Kompetensområden (konsult)", "Kompetensområden"],
  ["Roll (klassificering)", "Roll i köpet"], ["Säljsteg", "Stadium"], ["Telefoner", "Telefon"], ["Typ av kund", "Kund"], ["Skapelsedatum", "Skapad"], ["Senaste uppdatering", "Senast ändrad"], ["Uppdaterad av", "Ändrad av"],
  ["Listmedlemmar", "På en utskickslista"], ["Listmedlem", "På en utskickslista"],
]

/** A line as it counts. The letter in a round picture says nothing that the name beside it does not, and a record's address may say which list it
 * was opened from. */
const plain = (line: string) => line.trim().replace(ID, "id").replace(/\?viewId=id$/, "").replace(/(\/objects?\/)(\w+)/, (_, at, kind) => at + (KINDS[kind] ?? kind)).replace(/(^|["\s])[A-ZÅÄÖ] (?=[A-ZÅÄÖ\d])/g, "$1").replace(/:$/, "").replace(/ : /g, ": ")
export const renamed = (screen: string) => RENAMED.reduce((all, [old, now]) => all.replaceAll(old, now), screen)

/** The rows of a list that are drawn beyond those in sight are as many as each program likes, so both end at the same row. */
function as_long(all: string[][]) {
  const rows = all.map((lines) => { const first = lines.find((one) => /^- \/url: \/object\/\w+\/id$/.test(one)); return lines.flatMap((one, i) => (one === first ? [i] : [])) })
  const least = Math.min(...rows.map((one) => one.length))
  return least > 5 ? all.map((lines, i) => (rows[i].length > least ? lines.slice(0, rows[i][least] - 1) : lines)) : all
}

/** What a line says to whoever reads it, without what sort of thing it is, and in which small words. */
const said = (line: string) => line.replace(/^- (\/url: )?/, (_, url) => url ?? "").replace(/^'?(button|link|text|heading|textbox|searchbox|checkbox|radio|switch|tab|tablist|tabpanel|option|combobox|dialog|alert|status|time|code|main|navigation|listitem|list|row|cell|gridcell|columnheader|grid|table|region|complementary|group|radiogroup|contentinfo|article|figure|banner|iframe|separator|document|img|strong|emphasis|paragraph)\b/, "").replace(/\[[a-z]+(=\w+)?\]/g, " ")
const words = (line: string) => (line.startsWith("- /url") ? [said(line).trim()] : said(line).toLowerCase().split(/[\s"':·,;()|→]+|\/(?=\s)/).filter((one) => /[\p{L}\d]/u.test(one)))

/** What one of two screens says and the other says nowhere, line by line, as `- ` for the first and `+ ` for the second. How a page is built and
 * how often it says a thing do not count, and records that both have must stand in the same order. */
export function screens(a: string, b: string, menu = false): string[] {
  // Behind these stands an example that says nothing.
  for (const [said, why] of [["Utanför den vältrampade stigen", "There is no such page here."], ["Tyvärr, något gick fel", "The page breaks down."]]) if (b.includes(said) && !a.includes(said)) return [why]
  const [x, y] = as_long((menu ? [renamed(a), b] : without_menu([renamed(a), b])).map((one) => one.split("\n").map(plain).filter(Boolean)))
  const only = (some: string[], others: string[], mark: string) => {
    const there = new Set(others.flatMap(words))
    return [...new Set(some)].filter((line) => words(line).some((one) => !there.has(one))).map((line) => `${mark} ${line}`)
  }
  const rows = (lines: string[]) => [...new Set(lines.flatMap((line, i) => (/^- \/url: \/object\//.test(line) ? [said(lines[i - 1] ?? "").trim()] : [])))]
  const [p, q] = [rows(x), rows(y)], both = [p.filter((one) => q.includes(one)), q.filter((one) => p.includes(one))].map((one) => one.join("\n"))
  return [...only(x, y, "-"), ...only(y, x, "+"), ...(both[0] === both[1] ? [] : ["The same records in another order."])].filter(counts)
}

/** Every record of a database: kind, id, and its fields. */
export type Rows = Map<string, { kind: string; row: Record<string, unknown> }>
export interface Change { kind: string; id: string; before?: Record<string, unknown>; after?: Record<string, unknown> }

export function changes(before: Rows, after: Rows): Change[] {
  const out: Change[] = []
  for (const [id, { kind, row }] of after) {
    const was = before.get(id)?.row
    if (!was) out.push({ kind, id, after: row })
    else if (JSON.stringify(was) !== JSON.stringify(row)) out.push({ kind, id, before: was, after: row })
  }
  for (const [id, { kind, row }] of before) if (!after.has(id)) out.push({ kind, id, before: row })
  return out
}

/** Who wrote a record last and when follows from the rest, and each side has its own idea of how. The old program did not keep who set something
 * aside in their inbox, nor as what. */
const ASIDE = new Set(["id", "dismissed_as", "made_via", "changed_via", "changed_at", "changed_by"])

/** Holds what one step did to two databases against each other. `names` leads from the ids that came on the first side to those of the second. */
export function stored(a: Change[], b: Change[], names: Map<string, string>, began: number): string[] {
  const plain = (value: unknown): string => {
    // Nothing is nothing, however it is written.
    const text = JSON.stringify(value === false || value === "" || (Array.isArray(value) && !value.length) ? null : (value ?? null)).replace(ID, (id) => names.get(id) ?? id)
    return text.replace(/"\d{4}-\d\d-\d\dT[\d:.+Z-]+"/g, (at) => (Date.parse(JSON.parse(at)) >= began - 1000 ? '"nu"' : JSON.stringify(new Date(JSON.parse(at)).toISOString())))
  }
  const fields = (one: Change) => {
    const all = new Set([...Object.keys(one.before ?? {}), ...Object.keys(one.after ?? {})]), out: Record<string, string> = {}
    for (const name of all) if (!ASIDE.has(name) && plain(one.before?.[name]) !== plain(one.after?.[name])) out[name] = plain(one.after?.[name])
    return out
  }
  const [x, y] = [a, b].map((all) => all.map((one) => ({ ...one, how: !one.before ? "made" : !one.after ? "gone" : "changed", now: fields(one) })))
  const pairs: [typeof x[0], typeof y[0]][] = [], left = new Set(y)
  for (const one of x) {
    const same = [...left].find((other) => other.id === (names.get(one.id) ?? one.id))
    if (same) { pairs.push([one, same]); left.delete(same) }
  }
  // What came new has another id on each side, so the two that are most alike belong together.
  const alike = (m: typeof x[0], n: typeof y[0]) => Object.entries(m.now).filter(([name, value]) => n.now[name] === value).length
  for (const one of x.filter((one) => one.how === "made" && !pairs.some(([m]) => m === one))) {
    const [best] = [...left].filter((other) => other.how === "made" && other.kind === one.kind).sort((m, n) => alike(one, n) - alike(one, m))
    if (best) { names.set(one.id, best.id); pairs.push([one, best]); left.delete(best) }
  }
  const out: string[] = [], called = (one: typeof x[0]) => `${one.kind} ${JSON.stringify(one.after?.name ?? one.after?.title ?? one.before?.name ?? one.before?.title ?? one.id)}`
  const short = (text: string | undefined) => (text === undefined ? "as it was" : text.length > 160 ? `${text.slice(0, 160)}…` : text)
  for (const one of x) if (!pairs.some(([m]) => m === one) && Object.keys(one.now).length) out.push(`- ${called(one)} ${one.how}: ${short(JSON.stringify(one.now))}`)
  for (const [m, n] of pairs) {
    const [was, is] = [fields(m), fields(n)]
    for (const name of new Set([...Object.keys(was), ...Object.keys(is)])) if (was[name] !== is[name] && !(name === "made_by" && was[name] === undefined)) out.push(`${called(n)} ${name}: - ${short(was[name])} + ${short(is[name])}`)
  }
  for (const one of left) if (Object.keys(one.now).length) out.push(`+ ${called(one)} ${one.how}: ${short(JSON.stringify(one.now))}`)
  return out.filter(counts)
}
