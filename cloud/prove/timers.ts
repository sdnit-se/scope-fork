// Tries the one alarm: on this machine, `bun cloud/prove/timers.ts`, or at Cloudflare, where `./deploy scope-trial --program cloud/prove` has been, with the
// company's name behind it. There it takes minutes, since a waiting job waits for real.
import { createServer } from "node:http"
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { laid, MODULES } from "../config.ts"
import { started } from "../local.ts"

const name = process.argv[2], cloud = `${import.meta.dir}/..`, dir = mkdtempSync(`${tmpdir()}/timers-`)
let failed = 0, said = "", address: string, headers: Record<string, string> = {}, ends = async () => {}, slow: (seconds: number) => string
const is = (what: string, holds: unknown, more: unknown = "") => { if (!holds) failed++; console.log(holds ? "ok  " : "FAIL", what, holds ? "" : JSON.stringify(more)) }
if (name) {
  const it = JSON.parse(readFileSync(`${process.env.XDG_CONFIG_HOME ?? `${process.env.HOME}/.config`}/scope/${name}.json`, "utf8"))
  address = it.address; headers = { "x-gate": it.secrets.GATE ?? "" }; slow = (seconds) => `https://httpbin.org/delay/${Math.min(seconds, 10)}`
} else {
  mkdirSync(`${dir}/front`); writeFileSync(`${dir}/front/index.html`, "")
  laid(dir, { name: "scope-trial", address: "http://127.0.0.1", object: "company" }, "one", `${dir}/front`, Object.fromEntries(Object.keys(MODULES).map((one) => [one, one === "scope.wasm" ? `${cloud}/build/${one}` : `${cloud}/${one}`])))
  const it = await started(dir, { says: (line) => (said += line) }), world = createServer((asks, answers) => setTimeout(() => answers.end("late"), Number(asks.url!.slice(1)) * 1000)).listen(0, "127.0.0.1")
  await new Promise((go) => world.on("listening", go))
  address = it.address; slow = (seconds) => `http://127.0.0.1:${(world.address() as { port: number }).port}/${seconds}`
  ends = async () => { world.close(); await it.ends() }
}
type Told = { left: number; said: [number, string][] }
const ask = async (path: string, body?: string): Promise<Told> => (await fetch(`${address}/s/${path}`, { method: "POST", body: body ?? "", headers })).json() as any
const until = async (holds: (it: Told) => boolean, seconds: number) => { let it = await ask("said"); for (const end = Date.now() + seconds * 1000; !holds(it) && Date.now() < end; await Bun.sleep(100)) it = await ask("said"); return it }
try {
  await ask("anew")
  const start = Date.now(); await ask("left", Array.from({ length: 50 }, (_, i) => `job ${i}`).join("\n"))
  const many = await until((it) => it.left === 0, 60)
  is("fifty jobs are done one after the other, in their order", many.left === 0 && many.said.every(([, what], i) => what === `job ${i}`), many)
  if (many.said.length) console.log(`     in ${many.said.at(-1)![0] - start} ms, ${((many.said.at(-1)![0] - many.said[0]![0]) / 49).toFixed(1)} from one to the next`)

  await ask("anew"); await ask("left", [slow(8), "after it", "and this"].join("\n"))
  const beside = await until((it) => it.left === 0, 40), at = (words: string) => beside.said.find(([, what]) => what.startsWith(words))?.[0] ?? NaN
  is("one that waits outside holds up nobody", at("and this") < at("heard") - 5_000 && at("heard") > 0, beside)

  await ask("anew"); await ask("left", "traps")
  const again = await until((it) => it.said.length > 0, 90)
  is("one that breaks off is tried again a minute later, and the alarm is not lost", again.said.length === 1, again)
} catch (e) { failed++; console.log("FAIL", e, said.slice(-2_000)) } finally { await ends(); rmSync(dir, { recursive: true, force: true }) }
console.log(failed ? `${failed} did not hold` : "all of it holds")
process.exit(failed ? 1 : 0)
