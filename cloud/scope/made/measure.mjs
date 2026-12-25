// node cloud/scope/made/measure.mjs PROGRAM: what the program costs to start, to keep and to ask.
import { spawn } from "node:child_process"
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"

const cloud = join(import.meta.dirname, "../.."), wasm = process.argv[2], here = mkdtempSync(join(tmpdir(), "whole-"))
mkdirSync(join(here, ".data")); copyFileSync(join(cloud, "rim.js"), join(here, "rim.js")); copyFileSync(join(import.meta.dirname, "made.js"), join(here, "made.js")); copyFileSync(wasm, join(here, "scope.wasm"))
writeFileSync(join(here, "workerd.capnp"), readFileSync(join(cloud, "workerd.capnp"), "utf8").replace("modules = [ ", 'modules = [ (name = "made.js", esModule = embed "made.js"), ').replace("bindings = [ ", 'bindings = [ (name = "SCOPE_SECRET", text = "a word for trials that is long enough"), (name = "SCOPE_ADDRESS", text = "https://crm.example.test"), '))
let said = "", child
const ask = (path, { method = "GET", headers = {}, body } = {}) => new Promise((good, bad) => {
  const asks = request({ socketPath: join(here, ".data/socket"), path, method, headers }, (got) => { const all = []; got.on("data", (d) => all.push(d)); got.on("end", () => good({ status: got.statusCode, text: Buffer.concat(all).toString() })) })
  asks.on("error", bad); asks.end(body)
})
const memory = () => { const all = readFileSync(`/proc/${child.pid}/smaps_rollup`, "utf8"); return Number(/Private_Dirty:\s+(\d+)/.exec(all)[1]) / 1024 }
const used = () => { const all = readFileSync(`/proc/${child.pid}/stat`, "utf8").split(") ")[1].split(" "); return (Number(all[11]) + Number(all[12])) * 10 }
async function start() {
  rmSync(join(here, ".data/socket"), { force: true })
  child = spawn(join(cloud, "node_modules/workerd/bin/workerd"), ["serve", "workerd.capnp"], { cwd: here })
  child.stdout.on("data", (d) => said += d); child.stderr.on("data", (d) => said += d)
  for (;;) { try { await ask("/held"); return } catch { await new Promise((r) => setTimeout(r, 5)) } if (child.exitCode !== null) throw Error(said) }
}
const stop = async () => { const gone = new Promise((r) => child.on("exit", r)); child.kill(); await gone }
const took = async (path, given, before) => { const since = performance.now(); const got = await ask(path, given); return [performance.now() - since, got] }
const middle = (all) => all.sort((a, b) => a - b)[all.length >> 1]
const signed = { method: "POST", headers: { authorization: "Bearer k", "content-type": "application/json" } }
const find = { ...signed, body: JSON.stringify({ steps: [{ do: "find", with: { kind: "company", fields: ["name", "field2"] } }] }) }
const PLACES = [["a page for robots", "/.well-known/oauth-authorization-server", {}], ["find a hundred", "/do", find], ["the types", "/scope.ts", { headers: signed.headers }], ["an agent says hello", "/mcp", { ...signed, body: '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' }]]

console.log(`${(statSync(wasm).size / 1e6).toFixed(2)} MB of program`)
const starts = []
for (let i = 0; i < 5; i++) { if (i) await stop(); await start(); const before = used(); const [ms, got] = await took(...PLACES[0].slice(1)); if (got.status !== 200) throw Error(`${got.status} ${got.text}\n${said.slice(-3000)}`); starts.push([ms, used() - before]) }
console.log(`the first answer after the process began: ${middle(starts.map(([ms]) => ms)).toFixed(0)} ms, ${middle(starts.map(([, cpu]) => cpu))} ms of processor`)
const many = []; for (let i = 0; i < 5; i++) many.push((await took("/instances/20", {}))[0] / 20)
const anew = []
for (let i = 0; i < 30; i++) { await ask("/anew"); anew.push((await took(...PLACES[0].slice(1)))[0]) }
const alone = []; for (let i = 0; i < 200; i++) alone.push((await took("/held", {}))[0])
console.log(`a new instance: ${middle(many).toFixed(2)} ms, and with the book read and the database looked over ${middle(anew).toFixed(1)} ms; a request that does nothing: ${middle(alone).toFixed(2)} ms`)
for (const [what, path, given] of PLACES) {
  const [first, got] = await took(path, given), all = []
  for (let i = 0; i < 200; i++) all.push((await took(path, given))[0])
  console.log(`${what.padEnd(20)} first ${first.toFixed(1)} ms, then ${middle(all).toFixed(2)} ms  (${got.status}, ${got.text.length} bytes: ${got.text.slice(0, 90).replaceAll("\n", " ")})`)
}
await stop(); await start(); await new Promise((r) => setTimeout(r, 500)); const empty = memory()
for (const [, path, given] of PLACES) await ask(path, given)
await new Promise((r) => setTimeout(r, 3000)); const held = JSON.parse((await ask("/held")).text), all = memory()
console.log(`after one of each: its own memory ${(held.wasm / 1e6).toFixed(1)} MB; workerd ${all.toFixed(0)} MB with it and ${empty.toFixed(0)} MB before anybody came`)
await stop()
if (process.env.SAID) console.log(said.slice(-4000))
rmSync(here, { recursive: true })
