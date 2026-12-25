// One Scope with a world of its own around it, and the only ways that a trial has into it: its door, its news, and the control of that world.
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

export const root = join(import.meta.dir, "../..")
export const wait = (ms: number) => new Promise((go) => setTimeout(go, ms))
/** Where every Scope here says that it is, so that both write the same links. Nobody listens there. */
export const HOME = "http://localhost:8791"
export const SECRET = "a word that keeps nothing secret here"

/** How a program is started, stopped and put back. Each kind of server has one of its own. */
export interface Program {
  what: string
  /** An empty place, and a server in it. */
  begin(at: Place): Promise<void>
  /** What is there now is what `again` goes back to. */
  keep(at: Place): Promise<void>
  again(at: Place): Promise<void>
  /** Makes a key for a role on the server itself. */
  key(at: Place, name: string, role: string): Promise<string>
  end(at: Place): Promise<void>
}

/** What a server is started with. */
export interface Place { name: string; folder: string; port: number; env: Record<string, string> }

export interface Got { status: number; head: Record<string, string>; body: unknown; ms: number }
export interface Heard { n: number; at: string; what: string; lines: { name: string; value: string }[]; body: string; base64: boolean; status: number }
export interface Letter { server: string; at: string; from: string; to: string[]; raw: string; sent: string }

const HEADERS = ["content-type", "location", "set-cookie", "content-disposition", "cache-control", "www-authenticate", "allow", "content-security-policy", "x-content-type-options", "etag", "content-range", "accept-ranges", "content-language", "referrer-policy", "vary"]

let ports = 21_000 + (process.pid % 900) * 8
async function free(): Promise<number> {
  for (;;) {
    const port = ports++
    try { Bun.listen({ hostname: "127.0.0.1", port, socket: { data() {} } }).stop(true); return port } catch { /* somebody has it */ }
  }
}

/** Runs something and gives what it says, or fails with that. */
export async function said(command: string[], env: Record<string, string> = {}, input?: string): Promise<string> {
  const child = Bun.spawn(command, { cwd: root, env: { ...process.env, ...env }, stdin: input === undefined ? "ignore" : new Blob([input]), stdout: "pipe", stderr: "pipe" })
  const [out, sorry] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  if (await child.exited) throw new Error(`${command.slice(0, 3).join(" ")}: ${sorry.slice(-1500)}${out.slice(-500)}`)
  return out.trim()
}

export class Side {
  place!: Place
  control = ""
  outside: Record<string, string> = {}
  /** What each caller sends to say who they are. */
  heads = new Map<string, Record<string, string>>()
  /** The kinds that were heard of since somebody took them. */
  news = new Set<string>()
  heardAt = 0
  private stand?: Bun.Subprocess
  private listening?: AbortController
  private asked = 0
  private letters = 0

  constructor(readonly name: string, readonly program: Program, readonly folder: string, readonly tools: { stand: string; clock: string; mover: string }) {}

  async begin() {
    mkdirSync(this.folder, { recursive: true })
    const port = await free()
    this.place = { name: this.name, folder: this.folder, port, env: {} }
    await this.world()
    Object.assign(this.place.env, {
      SCOPE_SECRET: SECRET, SCOPE_ADDRESS: HOME, SCOPE_LISTEN: `127.0.0.1:${port}`, SSL_CERT_FILE: `${this.folder}/../cert.pem`,
      SCOPE_OUTSIDE: `${this.outside.http} ${this.outside.smtp}`.replaceAll("127.0.0.1", "localhost"), LD_PRELOAD: this.tools.mover, CLOCK: this.tools.clock,
    })
    await this.program.begin(this.place)
    await this.ready()
  }

  /** The world outside begins, with the same seed on both sides, so that Google and Amazon give the same ids in the same story. */
  private async world() {
    const setup = JSON.parse(await Bun.file(join(root, "stand/world.json")).text())
    setup.seed = "same"
    setup.resend.tells = `http://127.0.0.1:${this.place.port}/webhooks/messaging/resend`
    writeFileSync(`${this.folder}/world.json`, JSON.stringify(setup))
    this.stand = Bun.spawn([this.tools.stand, `${this.folder}/world.json`], { env: { ...process.env, STAND_CERT: `${this.folder}/../cert.pem`, LD_PRELOAD: this.tools.mover, CLOCK: this.tools.clock }, stdout: "pipe", stderr: Bun.file(`${this.folder}/stand.log`) })
    const first = await (this.stand.stdout as ReadableStream<Uint8Array>).getReader().read()
    this.outside = JSON.parse(new TextDecoder().decode(first.value))
    this.control = this.outside.control
  }

  async ready() {
    for (const since = performance.now(); performance.now() - since < 60_000; await wait(10)) {
      if ((await fetch(`http://127.0.0.1:${this.place.port}/readyz`).catch(() => undefined))?.status === 200) return this.listen()
    }
    throw new Error(`${this.name} did not come up in a minute. See ${this.folder}/log`)
  }

  /** Goes back to what `keep` kept, and the world outside begins again too. */
  async again() {
    this.listening?.abort()
    await Promise.all([this.program.again(this.place), fetch(`${this.control}/over`, { method: "POST" })])
    this.asked = 0; this.letters = 0; this.news.clear()
    await this.ready()
  }

  async keep() { this.listening?.abort(); await this.program.keep(this.place) }

  async end() { this.listening?.abort(); this.stand?.kill(); await this.program.end(this.place) }

  /** Has a page open that hears all that is touched. */
  listen() {
    this.listening?.abort()
    const head = this.heads.get("scope")
    if (!head) return
    const stop = (this.listening = new AbortController())
    void (async () => {
      const line = await fetch(`http://127.0.0.1:${this.place.port}/live`, { headers: head, signal: stop.signal })
      const words = line.body!.pipeThrough(new TextDecoderStream()).getReader()
      for (let rest = ""; ; ) {
        const { value, done } = await words.read()
        if (done) return
        rest += value
        const all = rest.split("\n\n"); rest = all.pop()!
        for (const one of all) if (one.startsWith("data: ")) { for (const kind of one.slice(6).trim().split(" ")) if (kind) this.news.add(kind); this.heardAt = performance.now() }
      }
    })().catch(() => {})
  }

  /** Asks at any address. A page that sends somebody elsewhere is an answer, and nobody goes there by themselves. */
  async ask(method: string, path: string, head: Record<string, string> = {}, body?: string | Uint8Array): Promise<Got> {
    const since = performance.now()
    const got = await fetch(`http://127.0.0.1:${this.place.port}${path}`, { method, headers: head, body: body as BodyInit | undefined, redirect: "manual" })
    const bytes = new Uint8Array(await got.arrayBuffer()), kept: Record<string, string> = {}
    for (const name of HEADERS) { const value = name === "set-cookie" ? got.headers.getSetCookie().join("\n") : got.headers.get(name); if (value) kept[name] = value }
    let read: unknown
    try { const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); read = /json/.test(kept["content-type"] ?? "") && text ? JSON.parse(text) : text } catch { read = `base64 ${Buffer.from(bytes).toString("base64")}` }
    return { status: got.status, head: kept, body: read, ms: performance.now() - since }
  }

  do(who: string, call: unknown): Promise<Got> { return this.ask("POST", "/do", { "content-type": "application/json", ...this.heads.get(who) }, JSON.stringify(call)) }

  /** One operation as somebody, for whoever arranges a trial. */
  async must<T>(who: string, name: string, input: unknown = {}, more: object = {}): Promise<T> {
    const got = await this.do(who, { steps: [{ do: name, with: input }], ...more })
    if (got.status !== 200) throw new Error(`${this.name} refused ${name} to ${who}: ${JSON.stringify(got.body)}`)
    return (got.body as { answers: T[] }).answers[0]
  }

  async tell(path: string, body?: unknown, method = body === undefined ? "GET" : "POST"): Promise<unknown> {
    const got = await fetch(`${this.control}/${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) })
    const text = await got.text()
    if (!got.ok) throw new Error(`The stand of ${this.name} says to ${path}: ${text}`)
    return JSON.parse(text)
  }

  /** What was asked of the world outside since the last time that somebody looked, and the letters that it took. */
  async went(): Promise<{ asked: Heard[]; letters: Letter[] }> {
    const [asked, letters] = (await Promise.all([this.tell(`asked?after=${this.asked}`), this.tell("letters")])) as [Heard[], Letter[]]
    for (const one of asked) this.asked = Math.max(this.asked, one.n)
    const fresh = letters.slice(this.letters)
    this.letters = letters.length
    return { asked, letters: fresh }
  }

  /** Signs in as a browser does: to Google, where the account is chosen, and back. Gives the last answer. Whoever is let in is `who` from then on,
   * and what a browser carries while somebody is still on their way is kept as `who on the way`. */
  async signsIn(who: string, email: string, back = "/", more: Record<string, string> = {}): Promise<Got> {
    const jar: Record<string, string> = {}, head = () => ({ cookie: Object.entries(jar).map(([name, value]) => `${name}=${value}`).join("; "), "user-agent": "Same", ...more })
    const takes = (got: Got) => { for (const one of (got.head["set-cookie"] ?? "").split("\n")) { const [, name, value] = one.match(/^([^=]+)=([^;]*)/) ?? []; if (name && value) jar[name] = value; else if (name) delete jar[name] } }
    const begun = await this.ask("GET", `/auth/google?back=${encodeURIComponent(back)}`, head()); takes(begun)
    const google = begun.head.location?.replace("/auth?", "/choose?")
    if (!google?.startsWith("http")) return begun
    const chosen = await fetch(`${google}&${email === "nobody" ? "cancel=1" : `account=${encodeURIComponent(email)}`}`, { redirect: "manual" }), to = chosen.headers.get("location")
    if (!to) return { status: chosen.status, head: {}, body: await chosen.text(), ms: 0 }
    const met = await this.ask("GET", to.slice(HOME.length), head()); takes(met)
    if (jar["twenty-session"]) this.heads.set(who, { cookie: `twenty-session=${jar["twenty-session"]}`, origin: HOME })
    if (jar["scope-way"]) this.heads.set(`${who} on the way`, { cookie: `scope-way=${jar["scope-way"]}`, origin: HOME })
    return met
  }

  /** Whoever came in at a door with a code has a session from then on. */
  enters(who: string, got: Got) { const [, token] = (got.head["set-cookie"] ?? "").match(/twenty-session=([^;]+)/) ?? []; if (token) this.heads.set(who, { cookie: `twenty-session=${token}`, origin: HOME }) }
}
