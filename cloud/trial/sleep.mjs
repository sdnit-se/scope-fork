// What an object costs that has slept: workerd lets one go that nobody has asked for ten seconds, though a window is open, as Cloudflare does.
import { world } from "./world.mjs"

const it = await world(process.argv[2])
await it.start(); await it.ask("/make/40000")
const timed = async (path) => { const since = performance.now(); await it.ask(path); return (performance.now() - since).toFixed(2) }
const { socket } = await it.ask("/live", { headers: { connection: "Upgrade", upgrade: "websocket", "sec-websocket-version": "13", "sec-websocket-key": "AAAAAAAAAAAAAAAAAAAAAA==" } })
let heard = ""; socket.on("data", (d) => heard += d.subarray(2))
for (let i = 0; i < 20; i++) await it.ask("/hundred/1")
console.log(`awake: ${await timed("/hundred/1")} ms, ${await timed("/hundred/1")} ms; instances so far: ${it.instances()}`)
for (let i = 0; i < 3; i++) {
  await new Promise((r) => setTimeout(r, 12_000)); const before = it.instances()
  console.log(`after 12 s of sleep: ${await timed("/hundred/1")} ms, then ${await timed("/hundred/1")} ms; new instances: ${it.instances() - before}`)
}
await new Promise((r) => setTimeout(r, 12_000)); await it.ask("/stays"); console.log(`the window that was open all the time heard: ${heard}`)
socket.destroy(); await it.end()
