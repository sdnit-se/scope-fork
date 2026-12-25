// Asks what stands at an address of the free plan how much it may do: bun cloud/prove/free/ask.ts https://scope-trial-free.….workers.dev
const at = process.argv[2]!.replace(/\/$/, "")
const ask = async (path: string) => { const since = performance.now(), got = await fetch(at + path), text = (await got.text()).replace(/\s+/g, " ").slice(0, 160); return { status: got.status, ms: Math.round(performance.now() - since), text } }
const say = async (path: string) => { const { status, ms, text } = await ask(path); console.log(`${path.padEnd(28)} ${status} ${`${ms}`.padStart(6)} ms  ${text}`); return status }

await say("/makes")
console.log("\nHow long it may reckon")
// Several times each, since a call that is too long now and then is let through.
for (const where of ["worker", "reckons"]) for (const steps of [1e6, 1e7, 3e7, 1e8, 3e8, 1e9, 3e9, 1e10, 3e10]) { let bad = 0; for (let i = 0; i < 4; i++) if ((await say(`/${where}/${steps}`)) !== 200) bad++; if (bad === 4) break }
console.log("\nIn an alarm")
for (const steps of [1e7, 1e8, 1e9, 1e10]) { await say(`/wakes/${steps}`); await Bun.sleep(15_000); await say("/woke") }
console.log("\nA day's rows")
for (let n = 0; n < 14; n++) if ((await say("/writes/10000")) !== 200) break
for (let n = 0; n < 6; n++) { await say("/reads"); await Bun.sleep(10_000) }
console.log("\nAfter it has begun anew, and another object of the same account")
await say("/falls"); await say("/reads"); await say("/writes/1"); await say("/reads/0/another")
