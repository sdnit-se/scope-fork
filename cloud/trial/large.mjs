// What a large program costs: time to start, memory, a new instance, and the first call of one. The trial is blown up as `blown.mjs` says. `lazy` is how V8 does it by itself: it compiles a function when it is first called. The other way
// compiles all of them at the start, which is the worst that can come.
import { readFileSync, writeFileSync, rmSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { blown } from "./blown.mjs"
import { world } from "./world.mjs"

const own = readFileSync(process.argv[2] ?? join(import.meta.dirname, "../scope.wasm")), least = (all) => Math.min(...all)
const server = createServer((_, answers) => setTimeout(() => answers.end("x"), 500)).listen(0, "127.0.0.1"); await new Promise((r) => server.on("listening", r))
const slow = `http://127.0.0.1:${server.address().port}/`
console.log("size MB | functions | compiled | start ms | of it processor ms | memory MB after start | new instance and its first call ms | a call that reads 100 records ms | MB for each of 20 that wait outside")
for (const flags of ["", "--no-wasm-lazy-compilation"]) for (const megabytes of process.argv[2] ? [0] : [0, 5, 10, 20]) {
  const [wasm, functions] = blown(own, megabytes * 1e6), file = join(tmpdir(), `blown-${process.pid}.wasm`); writeFileSync(file, wasm)
  const it = await world(file, flags), starts = [], works = []
  for (let i = 0; i < 5; i++) { if (i) await it.stop(); starts.push(await it.start()); works.push(it.processor()) }
  const memory = it.memory()
  const timed = async (path, times = 9) => { const all = []; for (let i = 0; i < times; i++) { const since = performance.now(); await it.ask(path); all.push(performance.now() - since) } return least(all) }
  await it.ask("/make/40000")
  const hundred = await timed("/hundred/1"), renewed = []
  for (let i = 0; i < 9; i++) { await it.ask("/traps/5"); const since = performance.now(); await it.ask("/hundred/1"); renewed.push(performance.now() - since) }
  const before = it.memory(), waits = Array.from({ length: 20 }, () => it.ask("/outside", { method: "POST", body: slow }))
  await new Promise((r) => setTimeout(r, 300)); const most = it.memory(); await Promise.all(waits)
  console.log([(wasm.length / 1e6).toFixed(1), functions, flags ? "all at the start" : "lazy", least(starts).toFixed(0), least(works).toFixed(0), memory.toFixed(0), (least(renewed) - hundred).toFixed(1), hundred.toFixed(2), ((most - before) / 20).toFixed(2)].join(" | "))
  await it.end(); rmSync(file)
}
server.close()
