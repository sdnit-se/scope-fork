// Tries what stands around the object, in Cloudflare's own runtime on this machine: `bun cloud/prove/around.ts`. No account is needed.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { laid } from "../config.ts"
import { started } from "../local.ts"

const here = import.meta.dir, dir = mkdtempSync(`${tmpdir()}/around-`), port = 20_000 + Math.floor(Math.random() * 9_000), at = `http://127.0.0.1:${port}`
let failed = 0, said = ""
const is = (what: string, holds: unknown, more: unknown = "") => { if (!holds) failed++; console.log(holds ? "ok  " : "FAIL", what, holds ? "" : typeof more === "string" ? more : JSON.stringify(more)) }
const put = (file: string, text: string) => { mkdirSync(`${dir}/front/${file}`.replace(/\/[^/]*$/, ""), { recursive: true }); writeFileSync(`${dir}/front/${file}`, text) }

put("index.html", "<title>Scope</title>"); put("assets/index-one.js", "export {}".padEnd(5_000)); put("assets/index-one.js.br", "packed"); put("build-version.txt", "/assets/index-one.js\n")
const modules = { "main.js": `${here}/../main.js`, "door.js": `${here}/../door.js`, "paths.js": `${here}/../paths.js`, "rim.js": `${here}/company.js` }
const begins = async (place = {}, secrets = {}) => { laid(dir, { name: "scope-trial", address: at, jurisdiction: "eu", object: "company", ...place }, "one", `${dir}/front`, modules); return started(dir, { port, secrets, says: (line) => (said += line) }) }
let it = await begins()
try {
  const heard = async () => (await (await fetch(`${at}/healthz`)).json()) as { method: string; path: string; head: Record<string, string>; size: number }[]
  // What a browser says of a page that somebody goes to, and of a file that a page asks for.
  const browses = { headers: { "sec-fetch-mode": "navigate", accept: "text/html" } }, loads = { headers: { "sec-fetch-mode": "cors" } }

  // ── The front end ──
  const page = await fetch(`${at}/objects/companies`, browses), file = await fetch(`${at}/assets/index-one.js`)
  is("an address of the screens is the page", (await page.text()).includes("<title>Scope"))
  is("it says what may run in it", page.headers.get("content-security-policy")?.includes("script-src 'self'") && page.headers.get("x-content-type-options") === "nosniff", [...page.headers])
  is("the page is asked for each time", /max-age=0/.test(page.headers.get("cache-control") ?? ""), page.headers.get("cache-control"))
  is("a built file is kept for a year", file.headers.get("cache-control") === "public, max-age=31536000, immutable", file.headers.get("cache-control"))
  is("whoever is no browser gets the page too", (await (await fetch(`${at}/objects/companies`, loads)).text()).includes("<title>Scope"))
  is("none of that has come to the object", (await heard()).length === 0)
  is("a browser that goes to one of the object's addresses gets there", (await (await fetch(`${at}/auth/google`, browses)).json() as any).is === "the object")
  is("nothing is at an address with a dot", (await fetch(`${at}/wp-login.php`, loads)).status === 404)

  // ── Asking the object ──
  const asks = await fetch(`${at}/do`, { method: "POST", body: "{}", headers: { "content-type": "application/json", "x-scope-takes": "mine/0", "x-forwarded-for": "6.6.6.6" } })
  const last = (await heard()).at(-1)!
  is("a call gets there whole", asks.ok && last.size === 2 && last.method === "POST")
  is("nobody can write the lines that are ours", last.head["x-scope-takes"] === undefined && last.head["x-forwarded-for"] !== "6.6.6.6" && last.head["x-scope-call"]?.length === 36, last.head)
  is("and none of them goes out", ![...asks.headers.keys()].some((one) => one.startsWith("x-scope-")) && asks.headers.has("strict-transport-security"))
  is("too much is refused before the object hears of it", (await fetch(`${at}/do`, { method: "POST", body: "x".repeat(1_400_000) })).status === 413 && (await heard()).length === 2)
  const stream = new ReadableStream({ start: (c) => { for (let i = 0; i < 30; i++) c.enqueue(new Uint8Array(65_536)); c.close() } })
  is("also when nobody says how much it is", (await fetch(`${at}/do`, { method: "POST", body: stream, duplex: "half" } as any)).status === 413)
  const falls = await fetch(`${at}/do?falls`, { method: "POST", body: "{}" })
  is("a call is made again when the object goes away under it, by the same name", falls.status === 200 && (await falls.json() as any).times === 2, falls.status)

  // ── Files ──
  const PART = 1_048_576, bytes = crypto.getRandomValues(new Uint8Array(65_536)), large = new Uint8Array(26 * PART + 12_345).map((_, i) => bytes[(i * 7 + (i >> 16)) & 65_535])
  const send = (id: string, n: number, part: Uint8Array) => fetch(`${at}/file/${id}/${n}`, { method: "POST", body: part })
  const start = performance.now()
  for (let n = 0; n * PART < large.length; n += 3) await Promise.all([n, n + 1, n + 2].filter((one) => one * PART < large.length).map(async (one) => { const r = await send("big", one, large.slice(one * PART, (one + 1) * PART)); if (!r.ok) throw new Error(`${one}: ${r.status} ${await r.text()}`) }))
  console.log(`     26 MB went up in ${Math.round(performance.now() - start)} ms`)
  const parts = (await heard()).filter((one) => one.path.startsWith("/file/big/"))
  is("the object heard of each part twice, and held at most 1 KB of one", parts.length === 54 && Math.max(...parts.map((one) => one.size)) === 1024, parts.length)
  const began = performance.now(), down = await fetch(`${at}/file/big`), got = new Uint8Array(await down.arrayBuffer())
  console.log(`     and came down in ${Math.round(performance.now() - began)} ms`)
  is("the file is what it was", Bun.hash(got) === Bun.hash(large) && down.headers.get("content-length") === `${large.length}` && down.headers.get("content-type") === "application/pdf", [got.length, ...down.headers])
  const some = await fetch(`${at}/file/big`, { headers: { range: `bytes=${PART - 5}-${3 * PART + 4}` } }), piece = new Uint8Array(await some.arrayBuffer())
  is("a piece of it over several parts", some.status === 206 && Bun.hash(piece) === Bun.hash(large.slice(PART - 5, 3 * PART + 5)), piece.length)
  is("what the object says no to is not taken", (await send("closed", 0, large.slice(0, 10))).status === 403)
  is("a part that is too large is not taken", (await send("big", 0, large.slice(0, PART + 1))).status === 413)
  is("a file that is not there", (await fetch(`${at}/file/none`)).status === 404)
  const stops = new AbortController(), left = await fetch(`${at}/file/big`, { signal: stops.signal }); await left.body!.getReader().read(); stops.abort()

  // ── Too much ──
  const many = await Promise.all(Array.from({ length: 260 }, () => fetch(`${at}/marketing/intake/v1/submissions`, { method: "POST", body: "{}" }).then((r) => r.status)))
  is("a stranger who asks for too much is told to wait", many.includes(429) && many.includes(200), many.filter((one) => one === 429).length)
  is("and somebody who is signed in is not", (await fetch(`${at}/do`, { method: "POST", body: "{}", headers: { cookie: "__Host-twenty-session=abc" } })).status === 200)
  is("a file of a version that is gone", (await fetch(`${at}/assets/index-old.js`, { headers: { ...loads.headers, cookie: "__Host-twenty-session=abc" } })).status === 404)

  // ── A trial that opens with a word ──
  await it.ends(); it = await begins({ gated: true }, { GATE: "sesame" })
  const shut = await fetch(`${at}/do`, { method: "POST", body: "{}" }), opens = await fetch(`${at}/gate/sesame`, { redirect: "manual" }), cookie = opens.headers.get("set-cookie")?.split(";")[0] ?? ""
  is("nobody comes in without the word", shut.status === 403 && (await fetch(`${at}/gate/other`)).status === 403)
  is("whoever has the address with the word in it does", opens.status === 303 && (await fetch(`${at}/do`, { method: "POST", body: "{}", headers: { cookie } })).status === 200, [opens.status, cookie])
} catch (e) { failed++; console.log("FAIL", e); console.log(said.slice(-3_000)) } finally { await it.ends(); rmSync(dir, { recursive: true, force: true }) }
console.log(failed ? `${failed} did not hold` : "all of it holds")
process.exit(failed ? 1 : 0)
