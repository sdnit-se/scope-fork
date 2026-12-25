// What each thing costs. The clock stands still within an errand, so each is done many times in one and timed from here.
import { world } from "./world.mjs"

const least = (all) => Math.min(...all)
const it = await world(process.argv[2]); await it.start()
await it.ask("/make/40000")
const took = async (path) => {
  const all = []
  for (let i = 0; i < 7; i++) { const since = performance.now(); const got = await it.ask(path); all.push(performance.now() - since); if (got.status >= 400) throw Error(`${path}: ${got.text}`) }
  return least(all)
}
await took("/nothing/1")
const alone = await took("/nothing/1")
console.log(`a request that does nothing: ${alone.toFixed(2)} ms`)
for (const [what, many] of [["nothing", 1e6], ["select", 1e5], ["record", 5e4], ["cells", 5e4], ["hundred", 1000], ["hundred-cells", 1000], ["thousand", 100], ["thousand-cells", 100], ["write", 2e4], ["hmac", 2e4]]) {
  const got = (await it.ask(`/${what}/1`)).text
  console.log(`${what.padEnd(15)} ${((await took(`/${what}/${many}`) - alone) * 1000 / many).toFixed(2).padStart(9)} µs  (${got})`)
}
await it.end()
