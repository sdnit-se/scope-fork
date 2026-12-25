// Asks a Scope that stands at Cloudflare all the time, and says what came of it: bun cloud/prove/while.ts scope-trial 60. Meant for the time when a new
// version goes there, so that one sees what somebody who works just then would notice.
import { readFileSync } from "node:fs"

const [name, seconds] = process.argv.slice(2), it = JSON.parse(readFileSync(`${process.env.XDG_CONFIG_HOME ?? `${process.env.HOME}/.config`}/scope/${name}.json`, "utf8")), headers = { "x-gate": it.secrets.GATE ?? "" }
const start = Date.now(), end = start + Number(seconds) * 1000, all: { at: number; ms: number; status: number; path: string; said: string }[] = []
const asks = async (path: string, every: number) => {
  while (Date.now() < end) {
    const at = Date.now(), got = await fetch(it.address + path, { headers }).then(async (r) => ({ status: r.status, said: (await r.text()).slice(0, 200) }), (e) => ({ status: 0, said: `${e}` }))
    all.push({ at: at - start, ms: Date.now() - at, path, ...got })
    await new Promise((go) => setTimeout(go, Math.max(0, every - (Date.now() - at))))
  }
}
await Promise.all([asks("/version", 250), ...Array.from({ length: 6 }, () => asks("/s/write/1", 200)), ...Array.from({ length: 4 }, () => asks("/s/hundred/1", 200))])
all.sort((a, b) => a.at - b.at)
const calls = all.filter((one) => one.path !== "/version"), bad = calls.filter((one) => one.status !== 200), slow = calls.filter((one) => one.ms > 500)
console.log(`${calls.length} calls, ${bad.length} not answered as they should, ${slow.length} took more than half a second, the longest ${Math.max(...calls.map((one) => one.ms))} ms`)
for (const one of [...bad.slice(0, 8), ...slow.slice(0, 8)]) console.log(`  after ${(one.at / 1000).toFixed(1)} s: ${one.path} ${one.status} ${one.ms} ms ${one.status === 200 ? "" : one.said.slice(0, 120)}`)
let was = ""
for (const one of all.filter((one) => one.path === "/version" && one.status === 200)) { const now = one.said; if (now !== was) console.log(`  after ${(one.at / 1000).toFixed(1)} s: ${now}`); was = now }
