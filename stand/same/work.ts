// What people do in a day: every question and every change that the kinds and fields of Scope allow, and many that they do not. What the server
// says of its kinds decides what is tried, so a field that somebody adds next year is tried without a line here.
import type { Book } from "./book.ts"
import type { Chance } from "./chance.ts"
import type { Step } from "./pair.ts"
import type { Side } from "./side.ts"
import type { Types } from "./types.ts"

export interface Field { name: string; words: string; type: string; links?: string; choices?: { is: string; words?: string; retired?: boolean }[]; one: boolean; needed: boolean; fixed: boolean; common: boolean; sets: boolean; reads?: string[]; shown?: Record<string, unknown> }
export interface Kind { name: string; words: string; label: string; may: string[]; fields: Field[] }
type Row = Record<string, any>

/** Those who may ask, with how often. */
const PEOPLE: [number, string][] = [[30, "seller"], [12, "colleague"], [12, "recruiter"], [14, "marketer"], [16, "admin"], [5, "owner"], [3, "scope"], [2, "key of seller"], [2, "key of recruiter"], [2, "key of admin"], [1, "nobody"], [1, "stranger"]]
const WORDS = ["Norrsken", "möte", "offert", "Åsblick", "energi", "IT", "Sjö", "a", "ö", "e", "Björk Nord", "kund", "100%", "snake_case", "O'Brien", "\"citat\"", "back\\slash", "+4670", "0701", "070-174 10", "example.test", "@", ".", "finns inte", "  Umeå ", "ÅSBLICK", "asblick", "é", "2026", "molnflytt", "flytt", "SEK", "😀", "ß", "İ"]
const TEXTS = ["Ny text", "Åke Öberg-Älv", "  mellanslag runt  ", "Två\nrader", "tab\there", "\"citat\" och 'apostrof'", "back\\slash", "100 % _säkert_", "<b>fet</b> & så", "😀 smil 👩‍👩‍👧", "é å", "İstanbul ıı", "ﬁn ligatur", "null", "0", "{}", "', DROP TABLE company; --", "$1 ${x} $$", "​osynlig", "a", "Ö"]

export class Work {
  /** What each caller sees, asked for again when kinds or rights change. */
  kinds = new Map<string, Kind[]>()
  rows = new Map<string, Map<string, Row>>()
  gone = new Map<string, string[]>()
  calls: { id: string; who: string; kinds: string[] }[] = []
  n = 0
  private today = Date.now() - (Date.now() % 86_400_000)

  constructor(readonly chance: Chance, readonly side: Side, readonly book: Book, readonly types: Types, readonly area: string, readonly met: Set<string> = new Set()) {}

  /** Some of these fields, and rather those that nobody has met yet. */
  private fields(all: Field[], most: number, kind: string, what: "read" | "written"): Field[] {
    const fresh = all.filter((one) => !this.met.has(`${what} ${kind}.${one.name}`))
    return this.chance.some(fresh.length && !this.chance.once(3) ? [...fresh, ...this.chance.some(all, 2)].filter((one, i, them) => them.indexOf(one) === i) : all, most)
  }

  /** What there is, as Scope itself sees it. */
  async looks() {
    this.kinds.clear(); this.rows.clear(); this.gone.clear()
    for (const kind of await this.sees("scope")) {
      const fields = kind.fields.filter((one) => !one.common && one.type !== "secret" && one.type !== "links" && !one.reads).map((one) => one.name)
      const all = new Map<string, Row>()
      for (let after: string | undefined; ; ) {
        const { rows } = await this.side.must<{ rows: Row[] }>("scope", "find", { kind: kind.name, fields, limit: 2000, after })
        for (const row of rows) all.set(row.id, row)
        if (rows.length < 2000) break
        after = rows.at(-1)!.id
      }
      // The ways in that a trial itself stands on are nobody's to end.
      if (kind.name === "pass") all.clear()
      this.rows.set(kind.name, all)
      this.gone.set(kind.name, (await this.side.must<{ rows: Row[] }>("scope", "find", { kind: kind.name, fields: [], limit: 2000, trashed: true })).rows.map((row) => row.id))
    }
  }

  async sees(who: string): Promise<Kind[]> {
    if (!this.kinds.has(who)) {
      const got = await this.side.do(who, { steps: [{ do: "kinds" }] })
      this.kinds.set(who, got.status === 200 ? (got.body as any).answers[0].kinds : [])
    }
    return this.kinds.get(who)!
  }

  /** Takes in what history says has happened. */
  learns(lines: { kind: string; id: string; was?: Row; now?: Row; call?: string }[], who: string) {
    for (const line of lines) {
      const all = this.rows.get(line.kind) ?? new Map<string, Row>(), gone = this.gone.get(line.kind) ?? []
      this.rows.set(line.kind, all); this.gone.set(line.kind, gone)
      if (line.now?.erased === true) { all.delete(line.id); const at = gone.indexOf(line.id); if (at >= 0) gone.splice(at, 1); continue }
      if (["kind", "field", "role", "rights", "holds", "member", "setting"].includes(line.kind)) this.kinds.clear()
      const at = gone.indexOf(line.id)
      if (line.now && "trashed_at" in line.now) { if (line.now.trashed_at && at < 0) { gone.push(line.id); all.delete(line.id); continue } if (!line.now.trashed_at && at >= 0) gone.splice(at, 1) }
      if (!gone.includes(line.id)) all.set(line.id, { id: line.id, ...all.get(line.id), ...line.now })
    }
    const call = lines.find((one) => one.call)?.call
    if (call) { this.calls.push({ id: call, who, kinds: [...new Set(lines.map((one) => one.kind))] }); if (this.calls.length > 60) this.calls.shift() }
  }

  who() { return this.chance.weighed(PEOPLE) }
  ids(kind: string): string[] { return [...(this.rows.get(kind)?.keys() ?? [])] }
  /** A record of this kind. Now and then one in the trash, one of another kind, or one that nobody has. */
  id(kind: string, right = false): string {
    const c = this.chance, all = this.ids(kind)
    if (right || !c.once(12)) { if (all.length) return c.one(all); if (right) return c.id() }
    return c.weighed([[3, () => c.one(this.gone.get(kind)?.length ? this.gone.get(kind)! : [c.id()])], [2, () => c.one([...this.rows.values()].flatMap((one) => [...one.keys()].slice(0, 3)))], [2, () => c.id()], [1, () => "not-an-id"]])()
  }
  /** The kinds of the area that is tried, and now and then one that stands beside them. */
  kind(sees: Kind[], right = "see"): Kind | undefined {
    const its = this.book.areas[this.area], own = new Set([...(its?.kinds ?? []), ...(its?.more ?? [])])
    const open = sees.filter((one) => one.may.includes(right)), near = open.filter((one) => own.has(one.name))
    if (near.length && !this.chance.once(8)) return this.chance.one(near)
    return open.length ? this.chance.one(open) : undefined
  }

  // ── Values ──

  moment(): string {
    const c = this.chance, at = new Date(this.today + c.between(-400, 400) * 86_400_000 + c.below(86_400) * 1000)
    return c.weighed([[6, at.toISOString().replace(".000", "")], [2, at.toISOString()], [1, at.toISOString().replace(".000Z", "+02:00")], [1, at.toISOString().replace(".000Z", ".123456Z")], [1, "2026-10-25T00:30:00Z"], [1, "2027-03-28T01:00:00Z"], [1, "2026-12-31T23:30:00Z"]])
  }
  day(): string { const c = this.chance; return c.weighed([[8, () => new Date(this.today + c.between(-400, 400) * 86_400_000).toISOString().slice(0, 10)], [1, () => "2028-02-29"], [1, () => "2026-12-31"], [1, () => "2027-01-01"]])() }

  /** A value that the field takes, or with `right` false now and then one that it may not. */
  value(field: Field, right = true): unknown {
    const c = this.chance
    if (!right && c.once(2)) return c.one<unknown>([12, "x", true, [], {}, ["a"], "", { amount: 1 }, { amount: "1", currency: "SEK" }, { amount: 5, currency: "kr" }, "2026-02-30", "not a time", "0a0b0c0d", "x".repeat(10_050), 1e16, -1e-17, [null], [1], "me", null, "a@b", "@example.test", "https://", "localhost"])
    if (c.once(14)) return c.one([null, field.type === "text" ? "" : null])
    switch (field.type) {
      case "text": return field.one ? `${c.one(TEXTS)} ${this.n}-${c.below(1000)}` : c.weighed([[3, () => c.one(TEXTS)], [2, () => c.one(WORDS)], [2, () => `${c.one(["Alma", "Åke", "Zlatan", "éric", "Örjan", "ulla"])} ${c.below(100)}`], [1, () => "x".repeat(9_990)], [1, () => String(this.any(field) ?? "Umeå")]])()
      case "prose": return c.weighed([[5, () => c.some(TEXTS, 4).join(" ")], [2, () => `${c.one(TEXTS)}\n\n${c.some(WORDS, 6).join(" ")}`], [1, () => "Lång text om nätverk. ".repeat(600)]])()
      case "email": return c.weighed([[5, () => `${c.one(["ny", "Åsa.Öst", "info", "a+b", "UPPER"])}${this.n}@${c.one(["kund.example.test", "Example.test", "norrsken-energi.example.test"])}`], [2, () => String(this.any(field) ?? "a@example.test")]])()
      case "emails": return c.some(["a@example.test", "B@Example.test", "c+d@kund.example.test", "a@example.test"], 3)
      case "phone": return c.one(["+46701741000", "070-174 10 05", "0046 70 174 10 07", "08-123 45 67", "+47 22 12 34 56", "+1 (212) 555-0100", "(0)70 1741009"])
      case "phones": return c.some(["+46701741000", "070-174 10 05", "08-123 45 67", "+47 22 12 34 56"], 3)
      case "web": return c.one(["nordkraft.se", "https://www.Nordkraft.se/om?x=1#a", "http://user@sub.example.test:8080/", "www.example.test", "xn--smrgs-pra0j.example", "åäö.example.test", "example.test."])
      case "money": return { amount: c.one([0, 1, 100, 1250.5, 99.99, 0.01, 1234567.89, -500, 12.345, 850000, 100000000000]), currency: c.one(["SEK", "SEK", "SEK", "EUR", "USD", "NOK"]) }
      case "number": return c.one([0, 1, 2, 5, 0.35, 9.5e-7, -1, 1234.5678, 100, 1e6, 0.1, 33.333333333333336])
      case "flag": return c.once(2)
      case "date": return this.day()
      case "time": return this.moment()
      case "choice": { const open = (field.choices ?? []).filter((one) => !one.retired); return open.length ? c.one(open).is : c.one(["website", "other", "ny"]) }
      case "choices": { const open = (field.choices ?? []).filter((one) => !one.retired).map((one) => one.is); return c.some(open.length ? open : ["a", "b", "c"], 3) }
      case "link": return field.links === "member" && c.once(4) ? "me" : this.id(field.links ?? "company", right)
      case "any": return this.id(c.one(["company", "person", "deal", "task", "note"]), right)
      case "data": return c.one<unknown>([{ a: 1, "å": [1, 2, { b: null }] }, [1, "två", 3.5], "text", 5, true, { z: 1, a: 2, aa: 3 }, []])
      case "secret": return c.one(["hemligt", "åäö 😀", "x".repeat(300)])
      default: return "x"
    }
  }
  /** What some record has in that field now. */
  any(field: Field, kind?: string): unknown {
    for (const [name, all] of this.rows) { if (kind && name !== kind) continue; const held = [...all.values()].filter((row) => row[field.name] !== null && row[field.name] !== undefined); if (held.length) { const value = this.chance.one(held)[field.name]; return value && typeof value === "object" && "id" in value ? value.id : value } }
    return undefined
  }

  // ── Questions ──

  /** A test on one field. */
  test(kind: Kind, sees: Kind[], right = true): Row {
    const c = this.chance, field = c.one(kind.fields)
    const link = field.type === "link" || field.type === "links" ? sees.find((one) => one.name === field.links) : undefined
    if (link && c.once(3)) { const { field: inner, ...rest } = this.test(link, [], right); return inner ? { field: `${field.name}.${inner}`, ...rest } : { field: field.name, empty: c.once(2) } }
    const held = () => (c.once(3) ? this.value(field, right) : (this.any(field, kind.name) ?? this.value(field, right)))
    const span = () => (field.type === "date" || field.type === "time" ? c.one([this.day(), this.moment(), "now", "today", "week", "month-1m", "month+1m", "year-1y", "-30d", "now-2h", "quarter", "hour", "today+1d", "now+3w"]) : held())
    const ways: [number, () => Row][] = [[3, () => ({ empty: c.once(2) })]]
    if (field.type !== "secret" && field.type !== "links") ways.push([4, () => ({ is: c.once(3) ? [held(), held()] : held() })], [2, () => ({ not: held() })])
    if (field.type === "links") ways.push([4, () => ({ is: this.id(field.links ?? "task") })])
    if (["text", "prose", "email", "web", "phone", "phones", "emails", "choices", "money"].includes(field.type)) ways.push([4, () => ({ has: field.type === "money" ? c.one(["SEK", "EUR"]) : field.type === "choices" ? String(c.one(field.choices ?? [{ is: "a" }])?.is) : c.one(WORDS) })])
    if (["number", "money", "date", "time", "text"].includes(field.type)) ways.push([5, () => ({ from: span(), ...(c.once(2) ? { before: span() } : {}) })], [2, () => ({ [c.one(["from", "before", field.type === "time" && right ? "before" : "to"])]: span() })])
    if (!right && c.once(3)) return c.one<Row>([{ field: "nothing_like_it", is: 1 }, { field: `${field.name}.x`, is: 1 }, { field: field.name }, { field: field.name, has: "x" }, { field: field.name, to: span() }, { field: field.name, unknown: 1 }])
    return { field: field.name, ...c.weighed(ways)() }
  }
  where(kind: Kind, sees: Kind[], right = true, deep = 0): Row {
    const c = this.chance
    if (deep < 2 && c.once(4)) return { [c.one(["all", "any", "none"])]: Array.from({ length: c.between(right ? 1 : 0, 3) }, () => this.where(kind, sees, right, deep + 1)) }
    if (c.once(7)) return { words: c.one(WORDS) }
    return this.test(kind, sees, right)
  }
  order(kind: Kind, right = true): string[] {
    const c = this.chance, open = kind.fields.filter((one) => one.name !== "hash" && (!right || !["data", "secret", "choices", "emails", "phones", "any", "links"].includes(one.type)))
    return c.some(open, c.weighed([[5, 1], [3, 2], [1, 3]])).map((one) => (c.once(2) ? `-${one.name}` : one.name))
  }
  list(kind: Kind, sees: Kind[], right = true): Row {
    const c = this.chance, order = c.once(5) ? undefined : this.order(kind, right)
    const fields = c.once(8) ? undefined : [...new Set([...this.fields(kind.fields, c.between(1, 8), kind.name, "read").map((one) => one.name), ...(order ?? []).map((one) => one.replace(/^-/, ""))])]
    if (!right && c.once(5)) fields?.push("nothing_like_it")
    // Without its fields nobody could tell which rows are equal, so what is sorted by is always asked for.
    if (!fields && order) order.splice(0, order.length, ...order.filter((one) => !kind.fields.find((f) => f.name === one.replace(/^-/, ""))?.common))
    return { kind: kind.name, ...(fields ? { fields } : {}), ...(order?.length ? { order } : {}), ...(c.once(2) ? { where: this.where(kind, sees, right) } : {}), ...(c.once(2) ? { limit: c.one(right ? [1, 5, 20, 100, 500] : [0, 2001, 5]) } : {}), ...(c.once(8) ? { skip: c.one([1, 10, 150]) } : {}), ...(c.once(10) ? { trashed: true } : {}) }
  }
  async find(who: string, right = true): Promise<Step | undefined> {
    const sees = await this.sees(who), kind = this.kind(sees)
    if (!kind) return { who, call: { steps: [{ do: "find", with: { kind: "company" } }] } }
    const ask = this.list(kind, sees, right)
    if (this.chance.once(9)) ask.after = this.id(kind.name)
    return { who, call: { steps: [{ do: "find", with: ask }] } }
  }
  async beside(who: string, right = true): Promise<Step | undefined> {
    const sees = await this.sees(who), kind = this.kind(sees)
    if (!kind) return undefined
    // Which one comes next is only sure where no two are alike, so the ids decide at last.
    const { limit: _, fields: __, ...list } = this.list(kind, sees, right)
    return { who, call: { steps: [{ do: "beside", with: { id: this.id(kind.name), list: { ...list, order: [...(list.order ?? []), "id"] } } }] } }
  }
  async total(who: string, right = true): Promise<Step | undefined> {
    const c = this.chance, sees = await this.sees(who), kind = this.kind(sees)
    if (!kind) return undefined
    const by = () => { const field = c.one(kind.fields), link = sees.find((one) => one.name === field.links); return link && c.once(3) ? { by: `${field.name}.${c.one(link.fields).name}`, type: "" } : { by: field.name, type: field.type } }
    const first = by(), then = by(), per = ["day", "week", "month", "quarter", "year", "weekday", "month_of_year", "quarter_of_year"]
    const sums = kind.fields.filter((one) => one.type === "money" || one.type === "number")
    return { who, call: { steps: [{ do: "total", with: {
      kind: kind.name, ...(c.once(2) ? { where: this.where(kind, sees, right) } : {}), ...(c.once(4) ? {} : { by: first.by, ...(/date|time/.test(first.type) && !c.once(5) ? { per: c.one(per) } : {}) }),
      ...(c.once(4) ? { then: then.by, ...(/date|time/.test(then.type) ? { then_per: c.one(per) } : {}) } : {}), ...(sums.length && c.once(2) ? { sum: c.some(sums, 2).map((one) => one.name) } : {}),
      ...(c.once(3) ? { figures: [{ works: c.one(["average", "least", "most", "different", "filled", "yes"]), field: c.one(kind.fields).name }] } : {}), ...(c.once(12) ? { trashed: true } : {}),
    } }] } }
  }
  search(who: string): Step {
    const c = this.chance
    return { who, call: { steps: [{ do: "search", with: { words: c.once(3) ? `${c.one(WORDS)} ${c.one(WORDS)}` : c.one(WORDS), ...(c.once(3) ? { kinds: c.some(["company", "person", "deal", "note", "task", "opening", "nothing"], 2) } : {}), ...(c.once(3) ? { limit: c.one([1, 5, 50]) } : {}) } }] } }
  }
  history(who: string): Step {
    const c = this.chance, kind = c.one([...(this.book.areas[this.area]?.kinds ?? []), "company", "person", "deal"])
    if (c.once(3)) return { who, call: { steps: [{ do: "timeline", with: { record: this.id(kind) } }] } }
    return { who, call: { steps: [{ do: "changes", with: { record: this.id(kind), ...(c.once(2) ? { around: true } : {}) } }] } }
  }

  // ── Changes ──

  set(kind: Kind, right: boolean, make: boolean): Row {
    const c = this.chance, open = kind.fields.filter((one) => one.sets && !(one.fixed && !make)), out: Row = {}
    for (const field of make ? open.filter((one) => one.needed) : []) out[field.name] = field.name === "kind" ? "company" : field.name === "role" ? c.one(["seller", "recruiter"]) : field.name === "name" && ["kind", "field", "role"].includes(kind.name) ? `c_${"abcdefghij"[c.below(10)]}${this.n}` : this.value(field, right || !c.once(3)) ?? this.value({ ...field, type: field.type }, true)
    for (const field of this.fields(right ? open : kind.fields, c.between(1, 4), kind.name, "written")) if (!(field.name in out)) out[field.name] = this.value(field, right)
    return out
  }
  async change(who: string, right = true): Promise<Step | undefined> {
    const c = this.chance, sees = await this.sees(who), kind = this.kind(sees, right ? c.one(["make", "change", "trash"]) : "see")
    this.n++
    if (!kind) return { who, call: { id: c.id(), steps: [{ do: "change", with: { changes: [{ kind: "company", id: this.id("company"), set: { city: "Umeå" } }] } }] } }
    const one = (): Row => {
      const id = () => this.id(kind.name, right)
      return c.weighed<() => Row>([
        [kind.may.includes("make") ? 4 : 0.2, () => ({ kind: kind.name, id: c.id(), make: true, set: this.set(kind, right, true) })],
        [kind.may.includes("change") ? 7 : 0.2, () => { const at = id(), set = this.set(kind, right, false), row = this.rows.get(kind.name)?.get(at); return { kind: kind.name, id: at, set, ...(c.once(4) && row ? { from: Object.fromEntries(Object.keys(set).filter((name) => name in row).map((name) => [name, c.once(6) ? "något annat" : row[name] && typeof row[name] === "object" && "id" in row[name] ? row[name].id : (row[name] ?? null)])) } : {}) } }],
        [kind.may.includes("trash") ? 2 : 0.2, () => ({ kind: kind.name, id: id(), trash: true })],
        [kind.may.includes("trash") ? 1 : 0.1, () => ({ kind: kind.name, id: c.one(this.gone.get(kind.name)?.length ? this.gone.get(kind.name)! : [id()]), trash: false })],
        [1, () => ({ kind: kind.name, where: { all: [this.test(kind, sees, right), { field: "id", is: c.some(this.ids(kind.name), 5) }] }, set: this.set(kind, right, false) })],
      ])()
    }
    // Who may come in, and what the program goes by, are not for a throw of the dice: after a step or two nobody could do anything. New ones
    // may come, and those may change.
    const stands = new Set((["member", "holds", "pass", "role", "rights", "kind", "field", "setting", "mailbox"].includes(kind.name) ? [...(this.rows.get(kind.name)?.values() ?? [])] : []).filter((row) => !/^c_/.test(row.name ?? row.kind ?? "")).map((row) => row.id))
    const steps = [{ do: "change", with: { changes: Array.from({ length: c.weighed([[8, 1], [2, 2], [1, 4]]) }, one) } }]
    if (steps[0].with.changes.some((one) => stands.has(one.id) || (stands.size && one.where) || (one.make && ["holds", "rights", "pass"].includes(kind.name)))) return undefined
    if (c.once(12)) steps.push({ do: "change", with: { changes: [one()] } })
    return { who, call: { id: c.id(), steps, ...(c.once(6) ? { preview: true } : {}), ...(c.once(15) ? { through: "import" } : {}), ...(c.once(15) ? { part_of: c.once(2) && this.calls.length ? c.one(this.calls).id : c.id() } : {}) } }
  }
  undo(who: string): Step | undefined {
    const c = this.chance
    if (!this.calls.length) return undefined
    const call = c.once(2) ? this.calls.at(-1)! : c.one(this.calls)
    return { who: c.once(5) ? who : call.who, call: { id: c.id(), steps: [{ do: "undo", with: { call: call.id, ...(c.once(8) ? { also: [c.one(this.calls).id] } : {}) } }], ...(c.once(5) ? { preview: true } : {}) } }
  }
  erase(who: string): Step { const c = this.chance, kind = c.one(this.book.areas[this.area]?.kinds.length ? this.book.areas[this.area].kinds : ["note"]); return { who, call: { id: c.id(), steps: [{ do: "erase", with: { id: ["kind", "field", "role", "rights", "member", "holds", "pass"].includes(kind) ? this.id("note") : this.id(kind) } }] } } }

  // ── Any operation, by its type ──

  /** Something of a type, by the names that its fields have. */
  made(type: string, name: string, right: boolean, deep = 0): unknown {
    const c = this.chance, plain = type.replace(/ \| null$/, ""), many = plain.match(/^Array<(.+)>$/)
    if (!right && c.once(8)) return c.one<unknown>([null, 5, "x", [], {}, true])
    if (many) return Array.from({ length: c.between(0, deep > 2 ? 1 : 2) }, () => this.made(many[1], name, right, deep + 1))
    if (this.types.choices.has(plain)) return c.one(this.types.choices.get(plain)!)
    if (plain === "Where") { const kind = this.kinds.get("scope")!.find((one) => one.name === "person")!; return this.where(kind, this.kinds.get("scope")!, right) }
    if (this.types.rows.has(plain)) return Object.fromEntries(this.types.rows.get(plain)!.filter((prop) => !prop.optional || (deep < 4 && c.once(2))).map((prop) => [prop.name, this.made(prop.type, prop.name, right, deep + 1)]))
    if (plain === "Id") return this.id(this.leads(name), right)
    if (plain === "number") return c.one([0, 1, 2, 5, 100])
    if (plain === "boolean") return c.once(2)
    if (plain === "string") {
      if (/^at$|until|happened|ends_at/.test(name)) return this.moment()
      if (/email|address|^to$|^from$/.test(name)) return c.one(["seller@scope.example.test", "agnes.ahlgren@example.test", "nobody@example.test", "trasig"])
      if (name === "kind") return c.one(["company", "person", "deal", "form", "nothing"])
      if (name === "role") return c.one(["seller", "admin", "nothing"])
      if (/hash|sha/.test(name)) return c.once(3) ? "abc" : "ab12".repeat(16)
      return c.one([...TEXTS.slice(0, 8), c.id()])
    }
    return c.one<unknown>([null, "x", 1, {}])
  }
  /** The kind that a name of a field leads to. */
  leads(name: string): string {
    const all: Record<string, string> = { on: "company", of: "person", about: "person", to: "member", owner: "member", key: "pass", ways: "pass", note: "note", into: "person", record: "company", submission: "submission", mailing: "mailing", application: "application", member: "member", person: "person", list: "list", from: "list", draft: "draft", design: "design", letter: "letter", sorted: "sorted", connection: "connection", company: "company", job: "job", call: "call", links: "company", answers: "note", erase: "note", keep: "note", id: "company" }
    return all[name] ?? (this.rows.has(name) ? name : "company")
  }
  any_of(names: string[], who: string, right: boolean): Step | undefined {
    const c = this.chance, name = c.one(names), does = this.types.does.get(name)
    if (!does) return undefined
    return { who, call: { ...(does.writes ? { id: c.id() } : {}), steps: [{ do: name, with: this.made(does.with, name, right) }], ...(does.writes && c.once(4) ? { preview: true } : {}) } }
  }

  /** The next thing that somebody does. */
  async next(own: string[]): Promise<Step | undefined> {
    const c = this.chance, who = this.who(), right = !c.once(7)
    return await c.weighed<() => Promise<Step | undefined> | Step | undefined>([
      [28, () => this.find(who, right)], [8, () => this.total(who, right)], [5, () => this.beside(who, right)], [6, () => this.search(who)], [7, () => this.history(who)],
      [24, () => this.change(who, right)], [4, () => this.undo(who)], [1.5, () => this.erase(who)], [own.length ? 14 : 0, () => this.any_of(own, who, right)], [1, () => this.any_of([...this.types.does.keys()], who, right)],
    ])()
  }
}
