// What a company is made of at Cloudflare, written down once: for `./deploy`, and for the trials that run the same on a machine of ours. It is the
// form of a finished build, `.cloudflare/output/v1`, which `cf deploy --prebuilt` takes as it is.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs"

export type Place = {
  /** What it is called there. Everything of it begins with this name. */
  name: string
  /** The public address, such as https://crm.example.com. */
  address: string
  /** Where the company and its files lie, for good: it cannot be changed afterwards. */
  jurisdiction?: "eu" | "us"
  /** Whether the account has R2. Without it nobody can send files, and there is no copy outside of the object. */
  files?: boolean
  /** Whether nobody comes in without the word in `GATE`. */
  gated?: boolean
  /** What the object is called. It stands for good where it first came to be, so it is chosen among several. */
  object?: string
  account?: string
  vars?: Record<string, string>
}

/** The same on every file that the front end is made of. Nothing runs in the page but what was built with it, and no other site shows it in a frame. */
const HEADERS = `/*
  Content-Security-Policy: script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'
  X-Content-Type-Options: nosniff
  Strict-Transport-Security: max-age=31536000
/assets/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
`

/** A number of its own for each limit, since those of one account that have the same number count together. */
const numbered = (name: string, n: number) => `${(Number(BigInt(Bun.hash(name)) % 100_000_000n) + 1) * 10 + n}`

export const worker = ({ name, address, jurisdiction, files = true, gated, object, vars = {} }: Place, revision: string) => {
  const { hostname } = new URL(address), text = (value: string) => ({ type: "text", value })
  const limit = (n: number, limit: number) => ({ type: "rate-limit", namespace: numbered(name, n), simple: { limit, period: 10 } })
  const bucket = (what: string) => ({ type: "r2", name: `${name}-${what}`, ...(jurisdiction && { jurisdiction }) })
  return {
    name, compatibilityDate: "2026-12-01", compatibilityFlags: ["nodejs_compat", "global_fetch_strictly_public"],
    // A domain that is in the same account gets its entry and its certificate by itself.
    ...(hostname.endsWith(".workers.dev") ? { workersDev: true } : { workersDev: false, domains: [hostname] }), previewUrls: false,
    env: {
      ASSETS: { type: "assets" }, ...(files && { FILES: bucket("files"), COPIES: bucket("copies") }),
      // One office has one address, and somebody who works makes some ten calls in a second at the most.
      EACH: limit(1, 3_000),
      // The pictures in a mailing are all fetched from a few addresses of Google's.
      STRANGERS: limit(2, 200),
      ADDRESS: text(address), REVISION: text(revision), ...(object && { OBJECT: text(object) }), ...(jurisdiction && { JURISDICTION: text(jurisdiction) }), ...Object.fromEntries(Object.entries(vars).map(([key, value]) => [key, text(value)])),
      SCOPE_SECRET: { type: "secret" }, ...(gated && { GATE: { type: "secret" } }),
    },
    exports: { Company: { type: "durable-object", storage: "sqlite" } },
    // A night with Kleer reads for minutes, and what it reads takes some time to go through.
    limits: { cpuMs: 300_000 },
    // Only the lines that the program writes, which name nobody. What Cloudflare would write by itself has addresses in it, and lies outside the EU.
    observability: { enabled: true, redactQueryString: true, logs: { invocationLogs: false } },
  }
}

/** The modules that Cloudflare runs, as they stand in this folder. Nothing puts them together, so what runs there is what one reads here. */
export const MODULES = { "main.js": "esm", "door.js": "esm", "rim.js": "esm", "paths.js": "esm", "scope.wasm": "wasm" }

/** Lays a build out in `at`. The front end's files are in `front`, and `from` has the modules. */
export const laid = (at: string, place: Place, revision: string, front: string, from: Record<string, string>) => {
  const out = `${at}/.cloudflare/output`, one = `${out}/v1/workers/default`
  rmSync(out, { recursive: true, force: true })
  mkdirSync(`${one}/bundle`, { recursive: true })
  for (const [name, file] of Object.entries(from)) cpSync(file, `${one}/bundle/${name}`)
  // Cloudflare packs what it gives out by itself, for whoever can unpack it.
  cpSync(front, `${one}/assets`, { recursive: true, filter: (file) => !/\.(br|gz)$/.test(file) })
  writeFileSync(`${one}/assets/_headers`, HEADERS)
  const modules = Object.fromEntries(Object.keys(from).map((name) => [name, { type: MODULES[name as keyof typeof MODULES] ?? "esm" }]))
  writeFileSync(`${one}/worker.config.json`, JSON.stringify({ ...worker(place, revision), manifest: { type: "complete", mainModule: "main.js", modules } }, null, 2))
  writeFileSync(`${out}/v1/config.json`, JSON.stringify({ producer: { name: "scope", version: "1" }, ...(place.account && { settings: { accountId: place.account } }), buildContext: { isPreview: false } }))
  return one
}
