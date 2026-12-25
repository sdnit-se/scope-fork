// Measures a Scope that stands at Cloudflare, from where this runs: bun cloud/prove/real.ts scope-trial [sleep]. With `sleep` it also lets the object fall
// asleep, which takes some minutes. The program there has to be `cloud/trial`.
import { readFileSync } from "node:fs"

const [name, more] = process.argv.slice(2), it = JSON.parse(readFileSync(`${process.env.XDG_CONFIG_HOME ?? `${process.env.HOME}/.config`}/scope/${name}.json`, "utf8"))
const headers = { "x-gate": it.secrets.GATE ?? "" }, wait = (ms: number) => new Promise((go) => setTimeout(go, ms))
const ask = async (path: string, init: RequestInit = {}) => { const since = performance.now(), got = await fetch(it.address + path, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) } }), text = await got.text(); return { ms: performance.now() - since, status: got.status, text, headers: got.headers } }
const times = async (path: string, n = 40) => { const all: number[] = []; for (let i = 0; i < n; i++) { const { ms, status } = await ask(path); if (status !== 200) throw new Error(`${path}: ${status}`); all.push(ms) } all.sort((a, b) => a - b); return `${all[n >> 1]!.toFixed(1)} ms, one in ten over ${all[Math.floor(n * 0.9)]!.toFixed(1)}, fastest ${all[0]!.toFixed(1)}` }

const first = await ask("/s/nothing/1")
console.log(`the first call: ${first.ms.toFixed(0)} ms, by ${first.headers.get("cf-ray")?.split("-")[1]}`)
console.log(`the page: ${await times("/index.html")}`)
await ask("/s/make/40000")
for (const [what, path] of [["nothing", "/s/nothing/1"], ["one record", "/s/record/1"], ["100 records in one answer", "/s/hundred/1"], ["the same 100 times, in one call", "/s/hundred/100"], ["one record written", "/s/write/1"]] as const) console.log(`${what}: ${await times(path, path.endsWith("/100") ? 10 : 40)}`)
if (more === "sleep") for (const seconds of [15, 60, 180]) { await wait(seconds * 1000); const { ms } = await ask("/s/nothing/1"), again = await ask("/s/nothing/1"); console.log(`after ${seconds} s of quiet: ${ms.toFixed(0)} ms, and right after that ${again.ms.toFixed(0)}`) }
