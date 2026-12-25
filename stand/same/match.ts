// What counts as the same answer from two programs that were asked the same. An id that a server made is matched with the other's, one to one.
// A moment of the run may be a little later in one of them. Rows that are equal in what they are sorted by may stand in any order among each other.
// Everything else is a difference, down to the words of a refusal.

export interface Difference { at: string; old: unknown; new: unknown; why?: string }

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const MOMENT = /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d(?::?\d\d)?)?$/
const MAILED = /^\w{3}, \d{1,2} \w{3} \d{4} \d\d:\d\d:\d\d [+-]\d{4}$/
const PARTS = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d(?::?\d\d)?)?|\w{3}, \d{1,2} \w{3} \d{4} \d\d:\d\d:\d\d [+-]\d{4}|(?<![\w.])1[5-9]\d{8}(?:\d{3})?(?![\w.])|[A-Za-z0-9_\-+/=~.]{20,})/
/** How far apart the same moment may be in the two: they are asked at once, and one may be slower. */
const APART = 2_500

type Row = Record<string, unknown>
const isRow = (one: unknown): one is Row => typeof one === "object" && one !== null && !Array.isArray(one)
const isNothing = (one: unknown) => one === null || one === undefined

export interface Rules {
  /** Fields that a list is sorted by, where the answer does not say it. By the path, without numbers. */
  sorted?: (path: string) => string[] | undefined
  /** Paths whose lists have no order. */
  loose?: (path: string) => boolean
}

export class Matcher {
  private to = new Map<string, string>()
  private from = new Map<string, string>()
  private made: string[] = []
  /** Moments that the trial itself has sent, which nobody may move. */
  readonly sent = new Set<number>()
  /** Spans in which much was done, such as a night. What was done in one may have come at any time in it. */
  readonly long: [number, number][] = []
  /** Moments of the old one's that somebody may ask about, and what they are in the other. */
  private times = new Map<string, string>()
  /** Lines of history, by their numbers. */
  private lines = new Map<number, number>()
  /** What differs and does not count, with how often and where it was seen first. */
  readonly notes = new Map<string, { times: number; first: string }>()

  constructor(readonly places: [old: string, now: string, both: string][] = []) {}

  /** One that knows as much, and goes on by itself. */
  copy(): Matcher {
    const out = new Matcher(this.places)
    out.to = new Map(this.to); out.from = new Map(this.from); out.lines = new Map(this.lines)
    for (const at of this.sent) out.sent.add(at)
    out.times = new Map(this.times); out.long.push(...this.long)
    return out
  }

  /** What the old one calls `text`, as the new one does. */
  there(text: string): string { return this.to.get(text) ?? text }
  /** Whether a record's id was made by each server for itself, so that nothing can be said of where it stands by it. */
  own(row: unknown): boolean { const id = typeof row === "string" ? row : (row as Row | undefined)?.id; return typeof id === "string" && (this.to.get(id) ?? id) !== id || (typeof id === "string" && (this.from.get(id) ?? id) !== id) }

  /** Everything in something that is to be sent, as the new one calls it. */
  over<T>(value: T): T {
    if (typeof value === "string") {
      const whole = this.to.get(value)
      if (whole !== undefined) return whole as T
      return value.replace(new RegExp(PARTS, "g"), (one) => this.to.get(one) ?? this.times.get(one) ?? one) as T
    }
    if (Array.isArray(value)) return value.map((one) => this.over(one)) as T
    if (isRow(value)) return Object.fromEntries(Object.entries(value).map(([name, one]) => [name, (name === "after" || name === "before") && typeof one === "number" ? this.line(one) : this.over(one)])) as T
    return value
  }
  /** The line of history that is the same place in the other's. */
  line(n: number): number {
    let best: [number, number] | undefined
    for (const one of this.lines) if (one[0] <= n && (!best || one[0] > best[0])) best = one
    return best ? best[1] + (n - best[0]) : n
  }

  private note(what: string, at: string) { const one = this.notes.get(what); if (one) one.times++; else this.notes.set(what, { times: 1, first: at }) }

  private pair(a: string, b: string): boolean {
    const there = this.to.get(a), here = this.from.get(b)
    if (there === undefined && here === undefined) { this.to.set(a, b); this.from.set(b, a); this.made.push(a); return true }
    return there === b && here === a
  }
  private back(mark: number) { while (this.made.length > mark) { const a = this.made.pop()!; this.from.delete(this.to.get(a)!); this.to.delete(a) } }

  /** Everything in which the two differ. Nothing when they are the same. */
  differs(a: unknown, b: unknown, at = "", rules: Rules = {}): Difference[] {
    this.knows(a, b)
    const mark = this.made.length, out: Difference[] = []
    this.walk(a, b, at, rules, out)
    if (out.length) this.back(mark)
    return out
  }

  /** An id that both have said is the same record, and is never taken for another that happens to look like it. */
  knows(a: unknown, b: unknown = a) {
    const ids = (value: unknown) => new Set(JSON.stringify(value ?? null).match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g))
    const there = ids(b)
    for (const one of ids(a)) if (there.has(one) && !this.to.has(one) && !this.from.has(one)) this.pair(one, one)
  }

  private same(a: unknown, b: unknown, at: string, rules: Rules): boolean {
    const mark = this.made.length, out: Difference[] = []
    this.walk(a, b, at, rules, out)
    if (out.length) this.back(mark)
    return !out.length
  }

  private walk(a: unknown, b: unknown, at: string, rules: Rules, out: Difference[]) {
    if (isNothing(a) && isNothing(b)) { if (a !== b) this.note("nothing is written as null in one and left out in the other", at); return }
    // It is written once in some minutes, by whichever question came just then.
    if (/(^|\.)used_at$/.test(at) && typeof a === typeof b) return
    if (typeof a === "string" && typeof b === "string") { const why = this.text(a, b, at); if (why !== true) out.push({ at, old: a, new: b, ...(why ? { why } : {}) }); return }
    if (typeof a === "number" && typeof b === "number") { if (!this.number(a, b, at)) out.push({ at, old: a, new: b }); return }
    if (Array.isArray(a) && Array.isArray(b)) return this.list(a, b, at, rules, out)
    if (isRow(a) && isRow(b)) {
      const names = [...new Set([...Object.keys(a), ...Object.keys(b)])]
      const [first, second] = [Object.keys(a).filter((one) => one in b), Object.keys(b).filter((one) => one in a)]
      if (first.some((one, i) => one !== second[i])) this.note("the fields of an object stand in another order", at.replace(/\.\d+/g, ""))
      for (const name of names) this.walk(a[name], b[name], at ? `${at}.${name}` : name, rules, out)
      return
    }
    if (a !== b) out.push({ at, old: a, new: b })
  }

  private number(a: number, b: number, at: string): boolean {
    // Each goes up, by steps that nobody goes by. That they stand in the same order is seen by the order of the lines.
    if (/(^|\.)(n|more)$/.test(at)) { if (a !== b && !this.lines.has(a)) this.lines.set(a, b); return true }
    if (a === b) return true
    if (a > 1.5e9 && a < 2e9 && Math.abs(a - b) * 1000 <= APART) return true
    if (a > 1.5e12 && a < 2e12 && Math.abs(a - b) <= APART) return true
    if (Math.abs(a - b) <= Math.abs(a) * 1e-12) { this.note("a figure differs in its last decimal of sixteen", at); return true }
    return false
  }

  private moment(a: string, b: string, at: string): boolean {
    const read = (one: string) => Date.parse(/(Z|[+-]\d\d(:?\d\d)?)$/.test(one.slice(10)) || MAILED.test(one) ? one.replace(/([+-]\d\d)$/, "$1:00") : `${one}Z`)
    const [x, y] = [read(a), read(b)]
    if (Number.isNaN(x) || Number.isNaN(y)) return a === b
    if (a !== b) { this.times.set(a, b); if (this.times.size > 20_000) this.times.delete(this.times.keys().next().value!) }
    if (x !== y && this.long.some(([from, to]) => x >= from && x <= to && y >= from && y <= to)) return true
    if (x !== y && (this.sent.has(x) || Math.abs(x - y) > (/:\d\d[:.]/.test(a.slice(11)) || MAILED.test(a) ? APART : 60_000))) return false
    if (a.replace(/\d/g, "0").replace(/\.0+/, "") !== b.replace(/\d/g, "0").replace(/\.0+/, "")) this.note("a moment is written in another way", `${at}: ${a} and ${b}`)
    return true
  }

  /** True when they say the same, or why they do not when there is more to say than the two themselves. */
  private text(a: string, b: string, at: string): true | string | undefined {
    if (ID.test(a) && ID.test(b)) return this.pair(a, b) || (this.to.has(a) ? "It was another record before." : "That one is another record here.")
    if (a === b) return true
    if (MOMENT.test(a) && MOMENT.test(b)) return this.moment(a, b, at) || undefined
    for (const [old, now, both] of this.places) { a = a.replaceAll(old, both); b = b.replaceAll(now, both) }
    // What is sealed stands in an address with its signs written out.
    const plain = (one: string) => one.replace(/%(2B|2F|3D)/gi, (sign) => decodeURIComponent(sign))
    ;[a, b] = [plain(a), plain(b)]
    if (a === b) return true
    const [x, y] = [a.split(PARTS), b.split(PARTS)]
    if (x.length !== y.length) return undefined
    for (let i = 0; i < x.length; i++) {
      if (x[i] === y[i]) continue
      if (i % 2 === 0) return undefined
      if (ID.test(x[i]) || ID.test(y[i])) { if (!ID.test(x[i]) || !ID.test(y[i]) || !this.pair(x[i], y[i])) return "It names another record."; continue }
      if ((MOMENT.test(x[i]) && MOMENT.test(y[i])) || (MAILED.test(x[i]) && MAILED.test(y[i]))) { if (!this.moment(x[i], y[i], at)) return undefined; continue }
      if (/^\d{10}(\d{3})?$/.test(x[i])) { if (!this.number(Number(x[i]), Number(y[i]), at)) return undefined; continue }
      if (!this.token(x[i], y[i], at)) return undefined
    }
    return true
  }

  /** Something long without a space: packed text is unpacked, and what is random is matched one to one. */
  private token(a: string, b: string, at: string): boolean {
    const open = (one: string) => {
      if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(one) || one.length < 24) return undefined
      try { const text = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.from(one, "base64")); return /[\x00-\x08\x0e-\x1f]/.test(text) ? undefined : text } catch { return undefined }
    }
    const [x, y] = [open(a), open(b)]
    if (x !== undefined && y !== undefined) return this.text(x, y, at) === true
    // Words with dots or lines between them are no secret.
    if (!/\d/.test(a + b) || Math.abs(a.length - b.length) > 4 || a.length > 2_000) return false
    if (!this.pair(a, b)) return false
    this.note("something random, or a mark of what was seen, is matched one to one", at.replace(/\.\d+/g, ""))
    return true
  }

  private list(a: unknown[], b: unknown[], at: string, rules: Rules, out: Difference[]) {
    const plain = at.replace(/\.\d+/g, "")
    if (a.length === b.length) {
      const mark = this.made.length, found: Difference[] = [], lines = new Map(this.lines)
      a.forEach((one, i) => { if (found.length < 40) this.walk(one, b[i], `${at}.${i}`, rules, found) })
      if (!found.length) return
      if (a.length < 2 && !rules.sorted?.(plain)) { out.push(...found); return }
      this.back(mark); this.lines = lines
    }
    // Not in the same order, or not the same. Each finds the other's that is like it, first by its id.
    const left = new Map<string, number[]>(), pairs: [number, number][] = [], alone: number[] = []
    b.forEach((one, i) => { const mark = this.mark(one, true); left.set(mark, [...(left.get(mark) ?? []), i]) })
    a.forEach((one, i) => { const rest = left.get(this.mark(one, false)); if (rest?.length) pairs.push([i, rest.shift()!]); else alone.push(i) })
    const others = [...left.values()].flat().sort((x, y) => x - y)
    // Two that are left may be the same but for what a mark cannot see, such as a moment.
    for (const i of [...alone]) {
      const j = others.find((j) => this.same(a[i], b[j], `${at}.${i}`, rules))
      if (j !== undefined) { pairs.push([i, j]); alone.splice(alone.indexOf(i), 1); others.splice(others.indexOf(j), 1) }
    }
    // What one statement wrote stands in history in any order.
    const by = rules.sorted?.(plain) ?? (/(^|\.)(changes|history|moves)$/.test(plain) ? ["call", "rule", "kind"] : plain.endsWith("hits") ? [] : undefined)
    for (const [i, j] of pairs) this.walk(a[i], b[j], `${at}.${i}`, rules, out)
    // Those of a total stand in the order of what they are known by, which may be such an id.
    const known = (x: unknown) => isRow(x) && ["key", "then"].some((name) => this.own(isRow(x[name]) ? x[name] : x[name]))
    const equal = (x: unknown, y: unknown) => plain.endsWith("groups") ? known(x) || known(y) : by !== undefined && by.every((name) => { if (/^-?id$/.test(name)) return this.own(x) || this.own(y); if (name === "kind" && isRow(x) && x.rule) return true; const [one, other] = [key(x, name), key(y, name)]; return one !== undefined && other !== undefined && this.same(one, other, at, {}) })
    // At the edge of a list that is cut off, one of several equal ones may stand here and another there.
    const edge = by && a.length === b.length && alone.length && equal(a.at(-1), b.at(-1)) && alone.every((i) => equal(a[i], a.at(-1))) && others.every((j) => equal(b[j], b.at(-1)))
    if (edge) this.note("which of several equal rows is the last of a list that is cut off", plain)
    else {
      const byId = (one: unknown) => (isRow(one) ? (one.id ?? one.record ?? one.name) : undefined)
      for (const i of [...alone]) {
        const mine = byId(a[i]), j = mine === undefined ? undefined : others.find((j) => { const its = byId(b[j]); return typeof its === "string" && typeof mine === "string" && this.there(mine) === its })
        if (j === undefined) continue
        this.walk(a[i], b[j], `${at}.${i}`, rules, out)
        alone.splice(alone.indexOf(i), 1); others.splice(others.indexOf(j), 1)
      }
      for (const i of alone.slice(0, 5)) out.push({ at: `${at}.${i}`, old: a[i], new: undefined, why: "Only the old one has it." })
      for (const j of others.slice(0, 5)) out.push({ at: `${at}.${j}`, old: undefined, new: b[j], why: "Only the new one has it." })
      if (alone.length + others.length > 10) out.push({ at, old: a.length, new: b.length, why: `${alone.length} are only in the old one, and ${others.length} only in the new one.` })
    }
    if (rules.loose?.(plain) || /(^|\.)(rests|may|roles)$/.test(plain)) return
    if (plain.endsWith("hits")) { this.note("search puts those of equal rank in another order", plain); if (pairs.some(([i, j]) => i === 0 && j !== 0)) this.note("search puts another one first", plain); return }
    pairs.sort((x, y) => x[0] - y[0])
    for (let k = 1, high = pairs[0]; k < pairs.length; k++) {
      if (pairs[k][1] > high[1]) { high = pairs[k]; continue }
      if (!equal(a[high[0]], a[pairs[k][0]])) { out.push({ at, old: brief(a, by), new: brief(b, by), why: "They stand in another order." }); return }
    }
    this.note("rows that are equal in what they are sorted by stand in another order", plain)
  }

  /** What stays of something when all that may differ is taken out. */
  private mark(value: unknown, there: boolean): string {
    if (typeof value === "string") {
      const one = (part: string) => {
        if (ID.test(part)) return there ? (this.from.has(part) ? part : "<id>") : (this.to.get(part) ?? "<id>")
        if (MOMENT.test(part) || MAILED.test(part)) { const at = Date.parse(part); return this.sent.has(at) ? String(at) : "<moment>" }
        return part.length > 19 && /\d/.test(part) && !/^\d+$/.test(part) ? "<token>" : part
      }
      let text = value
      for (const [old, now, both] of this.places) text = text.replaceAll(there ? now : old, both)
      return text.split(PARTS).map((part, i) => (i % 2 ? one(part) : part)).join("")
    }
    if (Array.isArray(value)) return `[${value.map((one) => this.mark(one, there)).join()}]`
    if (isRow(value)) return `{${Object.keys(value).filter((name) => !isNothing(value[name]) && name !== "n").sort().map((name) => `${name}:${this.mark(value[name], there)}`).join()}}`
    return String(value)
  }
}

/** What a row is sorted by, as an order sees it. Undefined where the row does not say, and then nobody knows that two are equal. */
export function key(row: unknown, name: string): unknown {
  let value: unknown = row
  for (const part of name.replace(/^-/, "").split(".")) value = isRow(value) ? value[part] : undefined
  if (value === undefined && !/^(call|rule)$/.test(name)) return undefined
  if (isRow(value)) value = "amount" in value ? value.amount : value.name
  return typeof value === "string" && !MOMENT.test(value) ? value.trim().toLowerCase() : (value ?? null)
}

const brief = (list: unknown[], by?: string[]) => list.slice(0, 12).map((one) => (isRow(one) ? Object.fromEntries(Object.entries(one).filter(([name]) => ["id", "name", ...(by ?? []).map((one) => one.replace(/^-/, ""))].includes(name))) : one))
