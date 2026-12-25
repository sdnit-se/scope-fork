// What nobody finds by chance: things that need a signature, a letter that came, or several steps one after the other. Chance goes on from there,
// with what these have made. The pretended company's records have ids that say what they are, see stand/company.blood.
import { createHash } from "node:crypto"
import { named, type Step } from "./pair.ts"
import type { Work } from "./work.ts"

export type Flow = (work: Work) => Step[] | Promise<Step[]>

export const its = (kind: string, n: number) => `0a0b0c0d-0000-4000-8${kind}-${String(n).padStart(12, "0")}`
const MEMBER = "001", TASK = "00a", PERSON = "00b", COMPANY = "00c", DEAL = "00d", NOTE = "00e", OPENING = "010", APPLICATION = "011", LIST = "012", FORM = "013"
const [ADMIN, SELLER, COLLEAGUE, RECRUITER, MARKETER] = [0, 1, 2, 3, 4].map((n) => its(MEMBER, n))
let count = 0
/** One operation, with an id that is the same in the same trial. */
const does = (who: string, name: string, input: unknown = {}, more: Partial<Step> & { preview?: boolean; expect?: string; id?: string; part_of?: string; through?: string } = {}): Step => {
  const { preview, expect, id, part_of, through, ...rest } = more
  return { who, call: { id: id ?? named(`${name} ${count++}`), steps: [{ do: name, with: input }], ...(preview ? { preview } : {}), ...(expect ? { expect } : {}), ...(part_of ? { part_of } : {}), ...(through ? { through } : {}) }, ...rest }
}
const make = (who: string, kind: string, id: string, set: object, more = {}) => does(who, "change", { changes: [{ kind, id, make: true, set }] }, more)
const set = (who: string, kind: string, id: string, set: object, more = {}) => does(who, "change", { changes: [{ kind, id, set }] }, more)
const trash = (who: string, kind: string, id: string, trash = true) => does(who, "change", { changes: [{ kind, id, trash }] })
const get = (path: string, more: Partial<Step> & { head?: Record<string, string>; enters?: string } = {}): Step => { const { head, enters, ...rest } = more; return { who: "nobody", visit: { method: "GET", path, ...(head ? { head } : {}), ...(enters ? { enters } : {}) }, ...rest } }
const post = (path: string, body: unknown, more: Partial<Step> & { head?: Record<string, string>; enters?: string; method?: string; base64?: boolean } = {}): Step => {
  const { head, enters, method, base64, ...rest } = more
  return { who: "nobody", visit: { method: method ?? "POST", path, body: typeof body === "string" ? body : JSON.stringify(body), head: { ...(typeof body === "string" ? {} : { "content-type": "application/json" }), ...head }, ...(enters ? { enters } : {}), ...(base64 ? { base64 } : {}) }, ...rest }
}
const sha = (text: string | Buffer) => createHash("sha256").update(text).digest("hex")
const form = (fields: Record<string, string>) => new URLSearchParams(fields).toString()
/** What the setting is called by its id, which is made of its name and so the same everywhere. */
const setting = (work: Work, name: string) => [...work.rows.get("setting")!.values()].find((one) => one.name === name)!.id as string
const FORM_TYPE = { "content-type": "application/x-www-form-urlencoded" }

// ── Getting in ──

const signin: Flow[] = [
  // The first thing that everybody does, and all the ways in which it goes wrong.
  (work) => [
    does("seller", "me"), does("admin", "ways"), does("seller", "profile"), does("key of admin", "profile"), does("nobody", "me"), does("stranger", "me"),
    { who: "a stranger", signs: { email: "newcomer@scope.example.test" } },
    { who: "a stranger", signs: { email: "unproven@scope.example.test" } },
    { who: "a stranger", signs: { email: "nobody" } },
    get("/auth/google/redirect?state=wrong&code=wrong"), get("/auth/google/redirect"), get("/auth/google?back=//elsewhere.example"),
    { who: "seller again", signs: { email: "seller@scope.example.test", back: "/objects/companies?x=1", head: { "x-forwarded-for": "10.0.0.1, 192.0.2.7", "accept-language": "sv-SE,sv" } } },
    does("seller again", "profile", {}, { as: "mine" }), does("seller again", "ways", {}, { as: "ways" }),
    does("seller", "ways.end", { ways: ["«mine:body.answers.0.pass»"] }), does("seller again", "me"),
    { who: "seller again", signs: { email: "seller@scope.example.test" } },
    post("/auth/out", {}, { who: "seller again", head: { origin: "https://elsewhere.example" } }), post("/auth/out", { pass: named("another") }, { who: "seller again" }), post("/auth/out", {}, { who: "seller again" }), post("/auth/out", {}), does("seller again", "me"),
    get("/privacy"), set("admin", "setting", setting(work, "privacy"), { value: "not an address" }), set("admin", "setting", setting(work, "privacy"), { value: "https://www.example.test/privacy" }), get("/privacy"),
    does("seller", "profile.change", { given: "Sigge", family: "Säljare", title: "Säljchef", zone: "Europe/London", language: "sv-SE", look: "dark", size: "large", opens: "page", week: "sunday", dates: "year_first", times: "12", numbers: "space_comma" }),
    does("seller", "profile"), does("seller", "profile.change", { zone: "Home 5" }), does("seller", "profile.change", { look: "pink" }), does("seller", "total", { kind: "deal", by: "closes", per: "week" }), does("key of seller", "profile.change", { title: "x" }),
    does("seller", "profile.change", { zone: "America/Los_Angeles" }), does("seller", "find", { kind: "task", fields: ["title", "due"], where: { field: "due", from: "today", before: "today+3d" }, order: ["due"] }), does("seller", "total", { kind: "task", by: "due", per: "day" }),
  ],
  // The second factor, from the first code to a lost phone.
  (work) => [
    does("seller", "second.begin", {}, { as: "new" }), does("seller", "second.prove", { kept: "«new:body.answers.0.kept»", code: "000000" }), does("seller", "second.prove", { kept: "nonsense", code: "000000" }),
    does("seller", "second.drop", { code: "123456" }),
    does("seller", "second.prove", { kept: "«new:body.answers.0.kept»", code: "«new:body.answers.0.secret|totp»" }), does("seller", "second.prove", { kept: "«new:body.answers.0.kept»", code: "«new:body.answers.0.secret|totp1»" }), does("seller", "profile"),
    { who: "seller", signs: { email: "seller@scope.example.test", back: "/objects/deals" } },
    post("/auth/second", { code: "000000" }, { who: "seller on the way" }), post("/auth/second", "{", { who: "seller on the way", head: { "content-type": "application/json" } }), post("/auth/second", { code: "123456" }), post("/auth/second", { code: "" }, { who: "seller on the way" }),
    { who: "time", later: 60 },
    post("/auth/second", { code: "«new:body.answers.0.secret|totp»" }, { who: "seller on the way", enters: "seller" }), post("/auth/second", { code: "«new:body.answers.0.secret|totp»" }, { who: "seller on the way" }), does("seller", "me"),
    does("admin", "second.begin", {}, { as: "admins" }), does("admin", "second.recover", { member: SELLER, hash: sha("ABCDEFGHJK"), code: "000000" }), does("admin", "second.prove", { kept: "«admins:body.answers.0.kept»", code: "«admins:body.answers.0.secret|totp»" }),
    does("admin", "second.recover", { member: ADMIN, hash: sha("ABCDEFGHJK"), code: "000000" }), does("admin", "second.recover", { member: COLLEAGUE, hash: sha("ABCDEFGHJK"), code: "000000" }), does("admin", "second.recover", { member: SELLER, hash: "short", code: "000000" }), does("admin", "second.recover", { member: SELLER, hash: sha("ABCDEFGHJK"), code: "000000" }),
    { who: "time", later: 60 },
    does("admin", "second.recover", { member: SELLER, hash: sha("ABCDEFGHJK"), code: "«admins:body.answers.0.secret|totp»" }), does("scope", "find", { kind: "second" }),
    { who: "seller", signs: { email: "seller@scope.example.test" } }, post("/auth/second", { code: "ABCDE FGHJX" }, { who: "seller on the way" }), post("/auth/second", { code: "abcde-fghjk" }, { who: "seller on the way", enters: "seller" }), does("seller", "profile"),
    set("admin", "setting", setting(work, "signin.second"), { value: true }), does("admin", "second.drop", { code: "000000" }),
    { who: "seller", signs: { email: "seller@scope.example.test" } }, post("/auth/enrol", {}, { who: "seller on the way", as: "enrol" }), post("/auth/enrol", { kept: "«enrol:body.kept»", code: "000000" }, { who: "seller on the way" }), post("/auth/enrol", { kept: "«enrol:body.kept»", code: "«enrol:body.secret|totp»" }, { who: "seller on the way", enters: "seller" }), post("/auth/enrol", {}, { who: "seller on the way" }), post("/auth/enrol", {}), does("seller", "profile"),
    set("admin", "setting", setting(work, "signin.second"), { value: false }),
    ...Array.from({ length: 11 }, (_, i) => does("seller", "second.drop", { code: `00000${i % 10}` })), { who: "time", later: 1000 }, does("seller", "second.drop", { code: "«enrol:body.secret|totp»" }), does("seller", "profile"),
  ],
  // Invitations, another address, a domain of the company's.
  () => {
    const one = named("an invitation"), two = named("a domain")
    return [
      make("admin", "invitation", named("invites a colleague"), { email: "seller@scope.example.test", role: "seller" }), make("admin", "invitation", named("invites to nothing"), { email: "x@scope.example.test", role: "nothing" }), make("seller", "invitation", named("may not"), { email: "x@scope.example.test", role: "seller" }),
      make("admin", "invitation", one, { email: "newcomer@scope.example.test", role: "seller" }), make("admin", "invitation", named("twice"), { email: "newcomer@scope.example.test", role: "recruiter" }), make("admin", "invitation", named("opens more"), { email: "y@scope.example.test", role: "owner" }),
      { who: "newcomer", signs: { email: "newcomer@scope.example.test", back: "/x", head: { "accept-language": "en" } } }, does("newcomer", "me"), does("newcomer", "profile"), does("newcomer", "find", { kind: "company", limit: 3 }), does("admin", "find", { kind: "invitation" }), does("admin", "find", { kind: "member", order: ["name"] }),
      does("newcomer", "email.ask", { email: "wrong" }), does("newcomer", "email.ask", { email: "seller@scope.example.test" }), does("newcomer", "email.ask", { email: "unproven@scope.example.test" }), get("/auth/email?proof=nonsense", { who: "newcomer" }),
      get("«letters:-1.raw|mail|/(\\/auth\\/email\\?proof=[^\\s\"<]+)/»"), get("«letters:-1.raw|mail|/(\\/auth\\/email\\?proof=[^\\s\"<]+)/»", { who: "newcomer" }), get("«letters:-2.raw|mail|/(\\/auth\\/email\\?proof=[^\\s\"<]+)/»", { who: "newcomer" }), does("newcomer", "profile"),
      ...Array.from({ length: 6 }, (_, i) => does("newcomer", "email.ask", { email: `another${i}@kund.example.test` })),
      does("admin", "domain.ask", { name: "gmail.com", email: "a@gmail.com" }), does("admin", "domain.ask", { name: "scope.example.test", email: "a@other.example.test" }), does("admin", "domain.ask", { name: "scope.example.test", email: "wrong" }), does("seller", "domain.ask", { name: "scope.example.test", email: "admin@scope.example.test" }), does("key of admin", "domain.ask", { name: "scope.example.test", email: "admin@scope.example.test" }),
      does("admin", "domain.ask", { name: "Scope.Example.test", email: "admin@scope.example.test" }), does("admin", "find", { kind: "domain" }), get("«letters:-1.raw|mail|/(\\/auth\\/domain\\?proof=[^\\s\"<]+)/»", { who: "admin" }), get("/auth/domain?proof=nonsense", { who: "admin" }), does("admin", "domain.ask", { name: "scope.example.test", email: "admin@scope.example.test" }), does("admin", "find", { kind: "domain" }),
      make("admin", "domain", two, { name: "kund.example.test" }), trash("admin", "invitation", one),
    ]
  },
]

// ── Agents and keys ──

const VERIFIER = "a-word-that-is-long-enough-to-be-one-of-these-verifiers", CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url"), BACK = "http://127.0.0.1:33418/callback"
const agents: Flow[] = [
  () => {
    const lets = { client_id: "«agent:body.client_id»", redirect_uri: BACK, code_challenge: CHALLENGE, code_challenge_method: "S256", state: "a state" }
    const code = (of: string) => `«${of}:body.answers.0.to|/code=([^&]+)/»`
    const token = (of: string, more = {}) => post("/oauth/token", form({ grant_type: "authorization_code", client_id: "CLIENT", redirect_uri: BACK, code_verifier: VERIFIER, code: "CODE", ...more }).replace("CLIENT", "«agent:body.client_id»").replace("CODE", code(of)), { head: FORM_TYPE })
    const mcp = (who: string, method: string, params: unknown = {}, id: unknown = 1) => post("/mcp", { jsonrpc: "2.0", ...(id === undefined ? {} : { id }), method, params }, { who, head: { accept: "application/json, text/event-stream" } })
    return [
      ...["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server", "/.well-known/oauth-authorization-server/mcp", "/mcp"].map((path) => get(path)), post("/mcp", "", { method: "DELETE" }),
      post("/oauth/register", "nonsense", { head: { "content-type": "application/json" } }), post("/oauth/register", { client_name: "x", redirect_uris: ["javascript:alert(1)"] }), post("/oauth/register", { client_name: "x", redirect_uris: ["https://claude.ai@example.com/"] }), post("/oauth/register", { redirect_uris: ["https://claude.ai/back"] }),
      post("/oauth/register", { client_name: "  Claude  ", redirect_uris: ["http://127.0.0.1:1/callback", "https://claude.ai/back"] }, { as: "agent" }),
      does("seller", "agent.asks", { client_id: "«agent:body.client_id»", redirect_uri: BACK }), does("seller", "agent.asks", { client_id: "«agent:body.client_id»", redirect_uri: "https://elsewhere.example/" }), does("seller", "agent.asks", { client_id: "nonsense", redirect_uri: BACK }), does("key of seller", "agent.asks", { client_id: "«agent:body.client_id»", redirect_uri: BACK }),
      does("seller", "agent.let", { ...lets, code_challenge_method: "plain" }), does("seller", "agent.let", lets, { as: "yes" }), { ...token("yes", { grant_type: "password" }) }, { ...token("yes", { code_verifier: "wrong" }) }, { ...token("yes"), as: "token" }, { who: "the agent", key: "«token:body.access_token»" },
      does("the agent", "me"), does("the agent", "profile"), does("the agent", "find", { kind: "company", limit: 2, fields: ["name", "owner"] }), set("the agent", "company", its(COMPANY, 4), { city: "Agentby" }), does("seller", "timeline", { record: its(COMPANY, 4) }), does("seller", "ways"),
      mcp("the agent", "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "same", version: "1" } }), mcp("the agent", "notifications/initialized", {}, undefined), mcp("the agent", "ping"), mcp("the agent", "tools/list"), mcp("the agent", "resources/list"), mcp("the agent", "nothing/like/it"), mcp("nobody", "tools/list"),
      ...["find", "change", "nothing"].map((name) => mcp("the agent", "tools/call", { name, arguments: name === "find" ? { kind: "company", limit: 2, fields: ["name"] } : { changes: [{ kind: "company", id: its(COMPANY, 5), set: { city: "Mcpby" } }] } })),
      mcp("the agent", "tools/call", { name: "do", arguments: { steps: [{ do: "find", with: { kind: "company", limit: 2, fields: ["name"] } }] } }), mcp("the agent", "tools/call", { name: "do", arguments: { steps: [{ do: "change", with: { changes: [{ kind: "company", id: its(COMPANY, 5), set: { city: "Mcpby" } }] } }], preview: true } }), mcp("the agent", "tools/call", { name: "do", arguments: { steps: [{ do: "nothing" }] } }), post("/mcp", "nonsense", { who: "the agent", head: { "content-type": "application/json" } }), post("/mcp", "[]", { who: "the agent", head: { "content-type": "application/json" } }), post("/mcp", "x", { who: "the agent", head: { "content-type": "text/plain" } }),
      { ...token("yes") }, does("the agent", "me"),
      does("seller", "agent.let", { ...lets, looks: true }, { as: "looks" }), { ...token("looks"), as: "token2" }, { who: "the looker", key: "«token2:body.access_token»" }, does("the looker", "me"), does("the looker", "kinds"), does("the looker", "find", { kind: "deal", limit: 3 }), set("the looker", "company", its(COMPANY, 4), { city: "Nej" }),
      post("/oauth/revoke", "token=nonsense", { head: FORM_TYPE }), post("/oauth/revoke", "token=«token2:body.access_token»", { head: FORM_TYPE }), does("the looker", "me"),
      does("seller", "agent.let", lets, { as: "late" }), { who: "time", later: 400 }, { ...token("late") }, does("admin", "find", { kind: "pass", fields: ["name", "member", "role", "ends_at", "why"], order: ["made_at"] }),
    ]
  },
  () => {
    const one = named("a key"), key = { id: one, name: "Webbplatsen", role: "seller", hash: sha("scope_a-key") }
    return [
      does("admin", "key.make", { ...key, name: " " }), does("admin", "key.make", { ...key, role: "nothing" }), does("admin", "key.make", { ...key, hash: "abc" }), does("admin", "key.make", { ...key, role: "confidential" }), does("seller", "key.make", key), does("key of admin", "key.make", key),
      does("admin", "key.make", { ...key, ends_at: "2027-06-01T00:00:00Z" }), does("admin", "key.make", { ...key, id: named("the same hash") }), { who: "a key", key: "scope_a-key" }, does("a key", "me"), does("a key", "find", { kind: "deal", limit: 2, fields: ["name"] }),
      does("admin", "key.role", { key: one, role: "recruiter" }), does("a key", "kinds"), does("a key", "find", { kind: "deal", limit: 2 }), does("admin", "key.role", { key: one, role: "nothing" }), does("admin", "key.role", { key: named("no key"), role: "seller" }), does("admin", "key.role", { key: one, role: "owner" }),
      set("a key", "person", its(PERSON, 300), { title: "Av en nyckel" }), does("admin", "key.end", { key: one }), does("a key", "me"), does("admin", "key.end", { key: one }), does("admin", "find", { kind: "pass", trashed: true }),
    ]
  },
]

// ── Files ──

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
const files: Flow[] = [
  (work) => {
    const file = (name: string) => named(`file ${name}`), begin = (who: string, name: string, to = name) => make(who, "file", file(name), { name: to })
    const part = (who: string, name: string, bytes: Buffer, n = 0) => post(`/file/${file(name)}/${n}`, bytes.toString("base64"), { who, base64: true, head: { "content-type": "application/octet-stream" } })
    const done = (who: string, name: string, on: string, size: number, more = {}) => does(who, "file.done", { id: file(name), on, size, ...more })
    const png = Buffer.from(PNG, "base64"), text = Buffer.from("En rad med åäö.\n".repeat(4)), pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n"), large = Buffer.alloc(1_048_576, "abcdefgh"), rest = Buffer.from("slutet")
    return [
      begin("seller", "avtal.txt"), done("seller", "avtal.txt", its(COMPANY, 3), 0), part("seller", "avtal.txt", text), part("recruiter", "avtal.txt", text), part("nobody", "avtal.txt", text), done("seller", "avtal.txt", its(COMPANY, 3), 5), done("seller", "avtal.txt", named("nothing there"), text.length), done("recruiter", "avtal.txt", its(DEAL, 3), text.length), done("seller", "avtal.txt", its(COMPANY, 3), text.length), done("seller", "avtal.txt", its(COMPANY, 3), text.length), part("seller", "avtal.txt", text),
      ...[{}, { range: "bytes=3-9" }, { range: "bytes=-5" }, { range: "bytes=900-" }, { "if-none-match": `"${file("avtal.txt")}"` }].map((head) => get(`/file/${file("avtal.txt")}`, { who: "seller", head })), get(`/file/${file("avtal.txt")}?save`, { who: "seller" }), get(`/file/${file("avtal.txt")}`), get("/file/nothing", { who: "seller" }), get(`/file/${named("no file")}`, { who: "seller" }), get(`/file/${file("avtal.txt")}`, { who: "recruiter" }), { who: "seller", visit: { method: "HEAD", path: `/file/${file("avtal.txt")}` } },
      begin("seller", "stor.bin"), part("seller", "stor.bin", rest, 1), done("seller", "stor.bin", its(DEAL, 5), large.length + rest.length), part("seller", "stor.bin", large, 0), done("seller", "stor.bin", its(DEAL, 5), large.length + rest.length), get(`/file/${file("stor.bin")}`, { who: "seller" }), get(`/file/${file("stor.bin")}`, { who: "seller", head: { range: "bytes=1048570-1048579" } }), part("seller", "stor.bin", Buffer.alloc(0)),
      begin("seller", "bild.png"), part("seller", "bild.png", png), done("seller", "bild.png", its(PERSON, 200), png.length, { picture: true }), does("seller", "pictures", { of: [its(PERSON, 200), its(PERSON, 201), its(COMPANY, 1)] }), does("seller", "find", { kind: "person", fields: ["name", "picture"], where: { field: "picture", empty: false } }), get(`/file/${file("bild.png")}`, { who: "seller" }),
      begin("seller", "ny bild.png", "ny bild (2) 'x'*.png"), part("seller", "ny bild.png", png), done("seller", "ny bild.png", its(PERSON, 200), png.length, { picture: true }), get(`/file/${file("bild.png")}`, { who: "seller" }), get(`/file/${file("ny bild.png")}`, { who: "seller" }), does("seller", "picture.drop", { of: its(PERSON, 200) }), does("seller", "pictures", { of: [its(PERSON, 200)] }), does("seller", "picture.drop", { of: named("nobody") }), does("seller", "picture.drop", { of: its(TASK, 1) }),
      begin("seller", "falsk.pdf"), part("seller", "falsk.pdf", text), done("seller", "falsk.pdf", its(COMPANY, 3), text.length), begin("seller", "brev.pdf"), part("seller", "brev.pdf", pdf), done("seller", "brev.pdf", its(COMPANY, 3), pdf.length, { picture: true }), done("seller", "brev.pdf", its(COMPANY, 3), pdf.length), get(`/file/${file("brev.pdf")}`, { who: "seller" }),
      begin("seller", "jag.png"), part("seller", "jag.png", png), done("seller", "jag.png", SELLER, png.length, { picture: true }), does("colleague", "pictures", { of: [SELLER, COLLEAGUE] }), begin("seller", "honom.png"), part("seller", "honom.png", png), done("seller", "honom.png", COLLEAGUE, png.length, { picture: true }),
      get("/logo"), begin("admin", "logga.png"), part("admin", "logga.png", png), done("admin", "logga.png", setting(work, "zone"), png.length, { picture: true }), done("admin", "logga.png", setting(work, "logo"), png.length, { picture: true }), get("/logo"), get("/logo", { head: { "if-none-match": `"${file("logga.png")}"` } }), does("admin", "picture.drop", { of: setting(work, "logo") }), get("/logo"),
      set("seller", "file", file("avtal.txt"), { name: "Avtal 2027.txt" }), set("recruiter", "file", file("avtal.txt"), { name: "Nej" }), trash("seller", "file", file("avtal.txt")), get(`/file/${file("avtal.txt")}`, { who: "seller" }), does("seller", "find", { kind: "file" }), does("seller", "find", { kind: "file", trashed: true }), does("seller", "changes", { record: its(COMPANY, 3), around: true }), does("seller", "search", { words: "avtal" }), does("admin", "erase", { id: file("stor.bin") }), get(`/file/${file("stor.bin")}`, { who: "seller" }),
      begin("seller", "glömd.txt"), part("seller", "glömd.txt", text), { who: "time", later: 700 }, does("scope", "find", { kind: "company", fields: ["logo", "logo_of"], where: { field: "logo_of", empty: false } }), { who: "time", later: 86_400 + 18 * 3600 }, does("scope", "find", { kind: "file" }),
    ]
  },
]

// ── What the website sends ──

const sends = (body: unknown, sign: object = {}, more: Partial<Step> = {}): Step => ({ who: "nobody", visit: { method: "POST", path: "/marketing/intake/v1/submissions", body: typeof body === "string" ? body : JSON.stringify(body), sign: { as: "website", ...sign } }, ...more })
const sent = (id: string, fields: object, more = {}) => ({ submissionId: id, sourceFormId: "website:contact", occurredAt: "2026-12-20T10:00:00Z", page: "https://www.example.test/kontakt", fields, ...more })
const ASKS = { name: "Ny Kund", email: "ny.kund@nytt.example.test", company: "Nytt Bolag AB", phone: "070-123 45 67", message: "Vi vill ha hjälp med nätverket.\nHör av er!" }
const intake: Flow[] = [
  () => [
    sends(sent("one", ASKS)), sends(sent("one", ASKS)), sends(sent("one", { ...ASKS, message: "Något annat" })), sends(sent("one", ASKS, { occurredAt: "2026-12-20T11:00:00+01:00" })),
    sends(sent("two", ASKS), { secret: "wrong" }), sends(sent("two", ASKS), { key: "nobody" }), sends(sent("two", ASKS), { late: 400 }), sends(sent("two", ASKS), { late: -400 }), post("/marketing/intake/v1/submissions", sent("two", ASKS)),
    sends("nonsense"), sends({ submissionId: "", sourceFormId: "x" }), sends({ submissionId: "x".repeat(300), sourceFormId: "x" }), sends({ submissionId: "three" }), sends("x".repeat(70_000)), sends(sent("spam", ASKS, { trap: "I am a robot" })), sends(sent("not spam", ASKS, { trap: "  " })),
    sends(sent("odd", { ...ASKS, name: "Noll\u0000tecken \ud800 halv", message: "<script>alert(1)</script>" })), sends(sent("unknown form", ASKS, { sourceFormId: "website:nothing" })), sends(sent("no address", { name: "Bara namn" })), sends(sent("person", { ...ASKS, email: "adam.alm@example.test" })),
    ...["website:newsletter", "website:event"].map((of) => sends(sent(of, { ...ASKS, newsletter: true, consent: "yes" }, { sourceFormId: of }))),
    ...Array.from({ length: 11 }, (_, i) => sends(sent(`many ${i}`, { ...ASKS, email: "samma@nytt.example.test" }))),
    ...["admin", "seller", "recruiter", "scope"].map((who) => does(who, "find", { kind: "submission", order: ["received"] })), does("seller", "inbox"), does("seller", "find", { kind: "person", where: { field: "email", has: "nytt.example" } }), does("seller", "find", { kind: "company", where: { field: "name", has: "Nytt" } }), does("seller", "find", { kind: "task", order: ["-made_at"], limit: 10 }),
  ],
  () => {
    const mail = (to: string[], raw: string): Step => ({ who: "the world", world: { path: "resend/arrive", body: { to, raw } } }), told = (id: string, body: unknown, more = {}): Step => ({ who: "nobody", visit: { method: "POST", path: "/webhooks/messaging/resend", body: typeof body === "string" ? body : JSON.stringify(body), sign: { as: "delivery", id, ...more } } })
    return [
      told("msg_a", { type: "email.nothing", data: {} }), told("msg_a", { type: "email.nothing", data: {} }), told("msg_b", "nonsense"), told("msg_c", {}, { secret: "d3Jvbmc=" }), told("msg_d", {}, { late: 900 }), post("/webhooks/messaging/resend", {}),
      mail(["ch_0123456789ab@in.example.test"], "From: Kim Lund <kim@kund.example.test>\r\nTo: info@scope.example.test\r\nSubject: Fråga om drift\r\nMessage-ID: <a1@kund.example.test>\r\n\r\nHej! Kan ni ringa?\r\n"), does("admin", "find", { kind: "delivery" }), does("scope", "find", { kind: "delivery" }),
    ]
  },
]

// ── Yes and no to mail ──

const audience: Flow[] = [
  () => {
    const person = its(PERSON, 210), told = (more = {}) => ({ person, email: "«them:body.answers.0.rows.0.email»", yes: true, source: "Sa det i telefon", happened: "2026-12-01T10:00:00Z", ...more })
    return [
      does("seller", "find", { kind: "person", fields: ["email"], where: { field: "id", is: person } }, { as: "them" }), does("seller", "consent.record", told()), does("seller", "consent.record", told({ yes: false, happened: "2026-12-02T10:00:00Z" })), does("seller", "consent.record", told({ email: "another@example.test" })), does("seller", "consent.record", told({ source: " " })), does("seller", "consent.record", told({ source: "x".repeat(2_001) })), does("seller", "consent.record", told({ happened: "2099-01-01T00:00:00Z" })), does("seller", "consent.record", told({ person: named("nobody") })), does("marketer", "consent.record", told({ about: "measuring" })), does("key of seller", "consent.record", told({ happened: "not a time" })),
      does("seller", "find", { kind: "person", fields: ["name", "address", "blocked_at", "blocked_why", "not_measured"], where: { field: "id", is: person } }), does("admin", "find", { kind: "address" }), does("admin", "find", { kind: "consent", order: ["-happened"] }), does("seller", "find", { kind: "address" }),
      set("seller", "person", person, { blocked_at: "2026-12-10T10:00:00Z", blocked_why: "Ville inte" }), does("admin", "find", { kind: "address" }), set("seller", "person", person, { blocked_at: null }), set("seller", "person", person, { blocked_at: null, blocked_why: "Ångrade sig" }), set("seller", "person", person, { email: "nyadress@example.test" }), trash("admin", "consent", "«consent:body.answers.0.rows.0.id»"),
      ...[0, 1, 3].map((n) => does("marketer", "audience", { list: its(LIST, n) })), does("seller", "audience", { list: its(LIST, 0) }), does("marketer", "audience", { list: named("no list") }),
      does("marketer", "list.add", { list: its(LIST, 0), where: { field: "title", is: "VD" } }), does("marketer", "list.add", { list: its(LIST, 0), from: its(LIST, 1) }), does("marketer", "list.add", { list: its(LIST, 0) }), does("marketer", "list.add", { list: its(LIST, 0), from: its(LIST, 1), where: { field: "title", is: "VD" } }), does("marketer", "list.add", { list: named("no list"), from: its(LIST, 1) }), does("seller", "list.add", { list: its(LIST, 2), where: { field: "id", is: person } }), does("marketer", "find", { kind: "listed", where: { field: "list", is: its(LIST, 0) }, order: ["made_at"], limit: 500 }),
      get("/marketing/newsletter/preferences/nonsense"), post("/marketing/newsletter/preferences/nonsense", "x=1", { head: FORM_TYPE }), get("/marketing/e/s/p/no/nonsense"),
    ].filter((one) => !JSON.stringify(one).includes("«consent:")) as Step[]
  },
]

export const flows: Record<string, Flow[]> = { signin, agents, files, intake, audience }
