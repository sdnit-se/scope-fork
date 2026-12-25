// What an object costs that has slept: workerd lets one go that nobody has asked for ten seconds, though a window is open, as Cloudflare does.
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { world } from "./world.mjs"

const it = await world(process.argv[2]), rim = join(it.here, "rim.js")
writeFileSync(rim, readFileSync(rim, "utf8").replace("this.door.__wasm_call_ctors()", "this.door.__wasm_call_ctors(); console.log('a new instance')"))
await it.start(); await it.ask("/make/40000")
const news = () => it.said.split("a new instance").length - 1, timed = async (path) => { const since = performance.now(); await it.ask(path); return (performance.now() - since).toFixed(2) }
const { socket } = await it.ask("/live", { headers: { connection: "Upgrade", upgrade: "websocket", "sec-websocket-version": "13", "sec-websocket-key": "AAAAAAAAAAAAAAAAAAAAAA==" } })
let heard = ""; socket.on("data", (d) => heard += d.subarray(2))
for (let i = 0; i < 20; i++) await it.ask("/hundred/1")
console.log(`awake: ${await timed("/hundred/1")} ms, ${await timed("/hundred/1")} ms; instances so far: ${news()}`)
for (let i = 0; i < 3; i++) {
  await new Promise((r) => setTimeout(r, 12_000)); const before = news()
  console.log(`after 12 s of sleep: ${await timed("/hundred/1")} ms, then ${await timed("/hundred/1")} ms; new instances: ${news() - before}`)
}
await new Promise((r) => setTimeout(r, 12_000)); await it.ask("/stays"); console.log(`the window that was open all the time heard: ${heard}`)
socket.destroy(); await it.end()
