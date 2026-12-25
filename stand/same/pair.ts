// Two Scopes that go through the same day. Each step is done in both at once, and what comes of it is held against each other: what is answered,
// what is heard of on the open pages, what is left to be done, and what went out into the world.
import { createHash, randomUUID } from "node:crypto"
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { Matcher, type Difference } from "./match.ts"
import { filled, Missing, type Kept } from "./refs.ts"
import { HOME, root, said, Side, wait, type Got, type Program } from "./side.ts"

export interface Call { steps: { do: string; with?: unknown }[]; id?: string; part_of?: string; through?: string; preview?: boolean; expect?: string }
/** One thing that somebody does. */
export interface Step {
  who: string
  call?: Call
  /** At a door, or any other address. */
  visit?: { method: string; path: string; head?: Record<string, string>; body?: string; base64?: boolean }
  /** The world outside is told something. */
  world?: { path: string; body?: unknown; method?: string }
  /** So many seconds pass. */
  later?: number
  /** Fields that the answer is sorted by, where the question does not say it. */
  sorted?: Record<string, string[]>
  /** What this is about, for whoever reads the report. */
  about?: string
  /** The name by which later steps find what was answered. See refs.ts. */
  as?: string
}
/** `lines` is what history says of it, in the words of the old one. */
export interface Came { old?: Got; new?: Got; differs: Difference[]; ms: number; lines: Line[]; missing?: string }
export interface Line { n: number; kind: string; id: string; call?: string; was?: Record<string, unknown>; now?: Record<string, unknown> }

/** Where a list is in an answer, and what it is sorted by, by what was asked. */
function sorting(step: Step) {
  const by: Record<string, string[]> = { ...step.sorted }
  step.call?.steps.forEach((one, i) => {
    const ask = one.with as Record<string, any> | undefined
    // Without an order they stand by their ids, which nobody chooses.
    if (one.do === "find") by[`answers#${i}.rows`] = ask?.order ?? []
  })
  return by
}

export class Pair {
  match = new Matcher()
  began = 0
  /** What each has answered that a later step may need, with every letter that went out as `letters`. */
  private kept: [Kept, Kept] = [new Map(), new Map()]
  private last: [number, number] = [0, 0]

  constructor(readonly old: Side, readonly now: Side, readonly clock: string) {}

  private places(): [string, string, string][] {
    const out: [string, string, string][] = [[`http://127.0.0.1:${this.old.place.port}`, `http://127.0.0.1:${this.now.place.port}`, "<here>"]]
    for (const name of ["http", "https", "smtp", "smtps", "control"]) for (const host of ["127.0.0.1", "localhost"]) out.push([`${this.old.outside[name]}`.replace(/127\.0\.0\.1|localhost/, host), `${this.now.outside[name]}`.replace(/127\.0\.0\.1|localhost/, host), `<${name}>`])
    return out
  }

  async both<T>(does: (side: Side) => Promise<T>): Promise<[T, T]> { return await Promise.all([does(this.old), does(this.now)]) }

  async begin() {
    this.morning(-10)
    await this.both((side) => side.begin())
    this.match = new Matcher(this.places())
    this.began = Date.now()
  }

  /** The invented company, and a way in for everybody who works there. */
  async company(calls: string[]) {
    await this.both(async (side) => {
      side.heads.set("scope", { authorization: `Bearer ${await side.program.key(side.place, "same", "scope")}` })
      side.heads.set("owner", { authorization: `Bearer ${await side.program.key(side.place, "the first", "owner")}` })
      side.heads.set("nobody", {})
      side.heads.set("stranger", { authorization: "Bearer scope_that-nobody-has-made" })
      side.listen()
    })
    const settings: [string, unknown, string?][] = [
      ["zone", "Europe/Stockholm"], ["country", "SE"], ["company", "Scope Example"], ["google.client", "scope.apps.googleusercontent.com", "google-secret"], ["gmail.client", "scope.apps.googleusercontent.com", "google-secret"], ["sorting", "acc", "clef-token"],
      ["mail", "", "smtp-secret"], ["mail.from", "crm@scope.example.test"], ["mail.senders", ["scope.example.test"]], ["mail.set", "letters"],
      ["reports.queue", ["https://sqs.eu-north-1.amazonaws.com/111122223333/letters-events", "https://sqs.eu-north-1.amazonaws.com/111122223333/mailings-events"]], ["reports.key", "AKIAEXAMPLEQUEUE", "queue-secret"],
      ["mailings.domains", ["scope.example.test"]], ["resend", "stand", "re_example"], ["resend.domain", "in.example.test"], ["delivery.key", "stand", "whsec_c2VjcmV0"], ["kleer", "4711", "kleer-key"],
    ]
    const rows = await this.both((side) => side.must<{ rows: { id: string; name: string }[] }>("scope", "find", { kind: "setting", fields: ["name"], limit: 2000 }))
    await Promise.all([this.old, this.now].map((side, i) => side.must("scope", "change", { changes: settings.flatMap(([name, value, secret]) => {
      const id = rows[i].rows.find((one) => one.name === name)?.id
      if (!id) throw new Error(`${side.name} has no setting ${name}.`)
      return [{ kind: "setting", id, set: { value: name === "mail" ? side.outside.smtps.replace("127.0.0.1", "localhost").replace("//", "//AKIAEXAMPLESMTP@") : value, ...(secret ? { secret } : {}) } }]
    }) })))
    await this.forgets()
    for (const call of [...calls,
      JSON.stringify({ steps: [{ do: "change", with: { changes: [{ kind: "mailbox", id: "5c0be000-0000-4000-8000-000000000002", make: true, set: { name: "Info", address: "info@scope.example.test", forwards_to: "ch_0123456789ab@in.example.test" } }] } }] }),
      JSON.stringify({ steps: [{ do: "change", with: { changes: [{ kind: "setting", id: "5c0be000-0000-4000-8000-000000000001", make: true, set: { name: "form.key.website", secret: "start-website" } }] } }] }),
    ]) {
      const came = await this.does({ who: "owner", call: { id: named(call), ...JSON.parse(call) }, about: "the company is made" })
      if (came.old?.status !== 200) throw new Error(`The company cannot be made: ${JSON.stringify(came.old?.body)}`)
      if (came.differs.length) this.first.push([{ who: "owner", call: JSON.parse(call), about: "the company is made" }, came])
    }
    await this.both(async (side) => { for (const who of ["admin", "seller", "colleague", "recruiter", "marketer"]) await side.signsIn(who, `${who}@scope.example.test`) })
    for (const role of ["seller", "recruiter", "admin"]) {
      const key = `scope_${role}-key-of-the-trial`, id = named(key)
      await this.both((side) => side.must("admin", "key.make", { id, name: `The ${role}'s program`, role, hash: createHash("sha256").update(key).digest("hex") }, { id: named(`make ${key}`) }))
      await this.both(async (side) => { side.heads.set(`key of ${role}`, { authorization: `Bearer ${key}` }) })
    }
    await this.both((side) => side.keep())
    await this.both((side) => side.ready())
    this.morning(1)
    await this.forgets()
    this.lastKept = [...this.last]
  }
  /** In what they were not alike while the company was made. */
  first: [Step, Came][] = []
  private lastKept: [number, number] = [0, 0]

  /** What has been heard and has gone out until now is no part of what comes. */
  private async forgets() {
    await this.quiet()
    while (performance.now() - Math.max(this.old.heardAt, this.now.heardAt) < 100) await wait(10)
    await this.both((side) => side.went())
    await Promise.all([this.told(this.old, 0), this.told(this.now, 1)])
    this.kept = [new Map(), new Map()]
    this.old.news.clear(); this.now.news.clear()
  }

  /** Both as they were when the company had just been made. */
  async again() {
    this.morning(1)
    await this.both((side) => side.again())
    this.match = new Matcher(this.places())
    this.last = [...this.lastKept]
    await this.forgets()
  }

  async end() { await this.both((side) => side.end()) }

  async does(step: Step): Promise<Came> {
    const since = performance.now(), by = sorting(step)
    const rules = { sorted: (path: string) => by[path] }
    if (step.later) return await this.passes(step.later, since)
    let theirs: Step
    try {
      theirs = this.match.over(step)
      ;[step, theirs] = [filled(step, this.kept[0]), filled(theirs, this.kept[1])]
    } catch (e) { if (e instanceof Missing) return { differs: [], ms: 0, lines: [], missing: e.what }; throw e }
    if (step.world) {
      const [a, b] = await Promise.all([this.old.tell(step.world.path, step.world.body, step.world.method), this.now.tell(theirs.world!.path, theirs.world!.body, theirs.world!.method)])
      if (step.as) { this.kept[0].set(step.as, a); this.kept[1].set(step.as, b) }
      const differs = this.match.differs(a, b, "world", rules), after = await this.follows()
      return { differs: [...differs, ...after.differs], lines: after.lines, ms: performance.now() - since }
    }
    this.moments(step)
    this.match.knows(step.call ?? step.visit)
    const ask = (side: Side, one: Step) => one.call ? side.do(one.who, one.call) : side.ask(one.visit!.method, one.visit!.path, { ...side.heads.get(one.who), ...one.visit!.head }, one.visit!.base64 ? Buffer.from(one.visit!.body!, "base64") : one.visit!.body)
    const [a, b] = await Promise.all([ask(this.old, step), ask(this.now, theirs)])
    if (step.as) { this.kept[0].set(step.as, a); this.kept[1].set(step.as, b) }
    const differs: Difference[] = []
    if (a.status !== b.status) differs.push({ at: "status", old: a.status, new: b.status })
    // The answers are parted, so that a list in one of several is known by its place.
    const parted = (got: Got) => { const body = got.body as Record<string, unknown>; return step.call && got.status === 200 && Array.isArray(body?.answers) ? { ...body, answers: undefined, ...Object.fromEntries((body.answers as unknown[]).map((one, i) => [`answers#${i}`, one])) } : got.body }
    differs.push(...this.match.differs(parted(a), parted(b), "", { sorted: (path) => by[path] }), ...this.match.differs(a.head, b.head, "head"))
    // Whatever only looks in Scope itself leaves nothing behind. All else may, also when it was refused.
    if (this.looks(step)) return { old: a, new: b, differs, lines: [], ms: performance.now() - since }
    const after = await this.follows()
    return { old: a, new: b, differs: [...differs, ...after.differs], lines: after.lines, ms: performance.now() - since }
  }

  /** Whether a step can only look, so that several may go at once. */
  looks(step: Step): boolean {
    if (step.call) return step.call.steps.every((one) => { const how = this.how[one.do]; return !how || how === "reads" })
    return step.visit?.method === "GET" && /^\/($|assets|scope\.ts|healthz|version|readyz|\.well-known|settings|objects)/.test(step.visit.path)
  }
  /** How each operation goes about it, as the book says. */
  how: Record<string, string> = {}

  /** Moments that somebody writes are to be kept exactly. */
  private moments(step: Step) { for (const [one] of JSON.stringify(step).matchAll(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d[^"\\ ]*/g)) { const at = Date.parse(one); if (!Number.isNaN(at)) this.match.sent.add(at) } }

  /** What comes after a step: what is left to be done is done, history has lines about it, the open pages hear of it, and something may go out. */
  private async follows(): Promise<{ differs: Difference[]; lines: Line[] }> {
    const differs: Difference[] = []
    await this.quiet()
    const [jobs, told] = await Promise.all([this.both((side) => side.must<{ jobs: unknown[] }>("scope", "jobs")), Promise.all([this.told(this.old, 0), this.told(this.now, 1)])])
    differs.push(...this.match.differs(told[0], told[1], "history"), ...this.match.differs(jobs[0].jobs.filter(this.lasts), jobs[1].jobs.filter(this.lasts), "jobs", { sorted: () => ["state", "at"] }))
    const heard = told[0].map((one) => one.kind), alike = () => this.old.news.size === this.now.news.size && [...this.old.news].every((one) => this.now.news.has(one)) && heard.every((one) => this.old.news.has(one))
    for (const since = performance.now(); ; await wait(3)) {
      if (alike() && performance.now() - Math.max(this.old.heardAt, this.now.heardAt, since) > 15) break
      if (performance.now() - since > 1_500) { differs.push({ at: "news", old: [...this.old.news].sort().join(" "), new: [...this.now.news].sort().join(" ") }); break }
    }
    this.old.news.clear(); this.now.news.clear()
    const [a, b] = await this.both((side) => side.went())
    ;[a, b].forEach((went, i) => this.kept[i].set("letters", [...((this.kept[i].get("letters") as unknown[]) ?? []), ...went.letters]))
    differs.push(...this.match.differs(a.letters.map(lettered), b.letters.map(lettered), "letters", { loose: () => true, sorted: () => [] }))
    const outside = (all: typeof a.asked) => all.filter((one) => !/^smtp|email\.\S*amazonaws/.test(one.what)).map((one) => ({ what: one.what, body: one.body, status: one.status, lines: one.lines.filter((line) => /^(authorization|content-type|x-amz-target)$/i.test(line.name)).map((line) => (/^aws4/i.test(line.value) ? { name: line.name, value: "signed" } : line)) }))
    differs.push(...this.match.differs(outside(a.asked), outside(b.asked), "outside", { loose: () => true, sorted: () => [] }))
    return { differs, lines: told[0] }
  }

  /** Whether a job is one that somebody left, and not a round that comes by itself. */
  private lasts = (one: unknown) => !this.rounds.has((one as { does: string }).does) || (one as { state: string }).state === "unsure"
  rounds = new Set<string>()

  /** Lets a whole minute come if it is near, so that what is done each minute falls between two steps in both. */
  async minute(): Promise<Came | undefined> {
    const at = () => (Date.now() + shift) % 60_000, shift = (await this.ahead()) % 60_000, since = performance.now()
    if (at() < 57_500) return undefined
    while (at() > 57_000) await wait(20)
    await wait(1_300)
    return { ...(await this.follows()), ms: performance.now() - since }
  }

  /** The time that each day here begins with: nine in the morning in Greenwich, and a little. */
  private morning(minutes: number) { const now = Date.now(); writeFileSync(this.clock, String(Math.round((now - (now % 86_400_000) + 9 * 3_600_000 + minutes * 60_000 + 3_000 - now) / 1000))) }

  /** The lines of history since the last time. */
  private async told(side: Side, i: 0 | 1): Promise<Line[]> {
    const out: Line[] = []
    for (;;) {
      const { changes } = await side.must<{ changes: Line[] }>("scope", "changes", { after: this.last[i] })
      out.push(...changes)
      if (changes.length) this.last[i] = changes.at(-1)!.n
      if (changes.length < 1000) return out
    }
  }

  /** Waits until nothing that is due is left in either. */
  async quiet(patience = 20_000) {
    await this.both(async (side) => {
      for (const since = performance.now(); performance.now() - since < patience; await wait(8)) {
        const { jobs } = await side.must<{ jobs: { state: string; due?: string; does: string }[] }>("scope", "jobs")
        const now = Date.now() + (await this.ahead())
        if (!jobs.some((one) => one.state === "under way" || (one.state === "waiting" && one.due && Date.parse(one.due) <= now))) return
      }
    })
  }

  private async ahead() { return Number(await Bun.file(this.clock).text()) * 1000 }

  /** Moves the clock of both and of all around them, and lets them do what has come due meanwhile. */
  private async passes(seconds: number, since: number): Promise<Came> {
    writeFileSync(this.clock, String(Math.round((await this.ahead()) / 1000 + seconds)))
    await wait(1_300)
    return { ...(await this.follows()), ms: performance.now() - since }
  }
}

const lettered = (one: { from: string; to: string[]; raw: string }) => ({ from: one.from, to: one.to, raw: one.raw })
/** An id made of a text, so that the same trial has the same ids. */
export function named(text: string): string {
  const hex = createHash("sha256").update(text).digest("hex")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

/** What both stand on: the world outside, a clock that can be moved, and a certificate. */
export async function tools(folder: string) {
  mkdirSync(folder, { recursive: true })
  const clock = `${folder}/clock/clock`, mover = `${folder}/clock.so`, stand = `${folder}/stand`
  mkdirSync(`${folder}/clock`, { recursive: true }); writeFileSync(clock, "0")
  await Promise.all([
    said(["./try", "program", "stand", stand]),
    said([process.env.BLOOD_CC ?? "clang", "-O2", "-shared", "-fPIC", "-o", mover, "stand/clock.c"]),
    existsSync(`${folder}/cert.pem`) ? "" : said(["openssl", "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "3650", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost", "-out", `${folder}/cert.pem`, "-keyout", `${folder}/cert.pem.key`]),
  ])
  return { clock, mover, stand }
}
export { HOME, randomUUID, root }
export type { Program }
