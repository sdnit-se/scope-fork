#!/usr/bin/env bun
// The same company twice, in today's Scope and in another: the same is asked and done in both, and what they answer is held against each other.
//
//     ./same server/customers              one area in a minute
//     ./same                               all of them, several at a time
//     ./same server/customers --seed=7     another day. The same number is the same day again
//     ./same --seconds=600 server/mail     a longer one
//     ./same teeth                         whether faults that are made on purpose are found, each of them
//     ./same again FILE                    the steps in a file, such as one that a difference left in .look/same, with all that is answered
//     ./same again kleer:0                 the same for a flow, by its area and its place there
//
// `--with=today` holds today's Scope against itself, which finds what is wrong with this and not with a server. .look/same gets everything that
// differed, each with the fewest steps that show it, and what was never met.
import { mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs"
import type { Book } from "./book.ts"
import { Chance } from "./chance.ts"
import { flows } from "./flows.ts"
import type { Difference } from "./match.ts"
import { named, Pair, tools, type Came, type Step } from "./pair.ts"
import { needs } from "./refs.ts"
import { Seen } from "./seen.ts"
import { root, said, Side, type Program } from "./side.ts"
import { image, Postgres, Today } from "./today.ts"
import { Types } from "./types.ts"
import { Work } from "./work.ts"

const args = process.argv.slice(2), flag = (name: string) => args.find((one) => one.startsWith(`--${name}=`))?.slice(name.length + 3)
const book: Book = JSON.parse(readFileSync(`${import.meta.dir}/book.json`, "utf8")), never: Record<string, string> = JSON.parse(readFileSync(`${import.meta.dir}/never.json`, "utf8"))
const plain = args.filter((one) => !one.startsWith("--")), replay = plain[0] === "again" ? plain[1] : undefined
const wanted = replay || plain[0] === "teeth" ? [] : plain.map((one) => one.replace(/^server\/|\/$/g, "").replace(/^base$/, "ground"))
for (const one of wanted) if (!book.areas[one]) { console.error(`There is no area ${one}. There are: ${Object.keys(book.areas).join(" ")}`); process.exit(2) }
const areas = wanted.length ? wanted : Object.keys(book.areas), seed = flag("seed") ?? "1", seconds = Number(flag("seconds") ?? 40), against = flag("with") ?? "today"
const out = flag("out") ?? `${root}/.look/same`, began = performance.now(), many = replay ? 1 : Number(flag("pairs") ?? 8)
/** What there is to do: an area on its own is parted into as many days as there are pairs. */
const tasks = areas.flatMap((area) => Array.from({ length: Math.max(1, Math.floor(many / areas.length)) }, (_, part) => ({ area, part })))
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true })
const folder = `${process.env.TMPDIR ?? "/tmp"}/same-${process.pid}`
if (plain[0] === "teeth") process.exit(await (await import("./bent.ts")).teeth())
const shown = (value: unknown, most = 600) => { const text = typeof value === "string" ? value : JSON.stringify(value) ?? "nothing"; return text.length > most ? `${text.slice(0, most)}…` : text }

/** What makes two differences the same one, found by other steps. */
const mark = (step: Step, one: Difference) => {
  const does = step.call ? [...new Set(step.call.steps.map((it) => it.do))].join(" ") : step.visit ? `${step.visit.method} ${step.visit.path.replace(/[0-9a-f-]{36}|[A-Za-z0-9_-]{24,}/g, "…").replace(/\?.*/, "")}` : step.signs ? "somebody signs in" : step.world ? `the world: ${step.world.path}` : "time"
  const where = one.at.replace(/\d+/g, "").replace(/\.+/g, "."), said = where === "sentence" || where === "status" ? `${shown(one.old, 60)} ${shown(one.new, 60)}`.replace(/[0-9a-f-]{36}/g, "…") : ""
  return `${does} · ${where} · ${one.why ?? ""}${said}`
}

interface Found { mark: string; step: Step; before: Step[]; one: Difference; times: number; few?: Step[]; came?: Came }
const found = new Map<string, Found>(), notes = new Map<string, { times: number; first: string }>()

async function start(name: string): Promise<{ pair: Pair; end: () => Promise<void> }> {
  const place = `${folder}/${name}`, stands = await tools(place)
  const built = await image(book.commit), postgres = new Postgres(`scope-same-${process.pid}-${name}`, place, stands.clock, stands.mover)
  ends.push(() => postgres.end())
  await postgres.begin()
  const other: Program = against === "today" ? new Today(postgres, built) : against.startsWith("bent") ? new (await import("./bent.ts")).Bent(new Today(postgres, built), against.slice(5)) : ((await import(`./${against}.ts`)).default as (place: string) => Program)(place)
  const pair = new Pair(new Side("old", new Today(postgres, built), `${place}/old`, stands), new Side("now", other, `${place}/now`, stands), stands.clock)
  pair.how = Object.fromEntries(Object.entries(book.does).map(([name, does]) => [name, does.how]))
  pair.rounds = new Set([...Object.entries(book.does).filter(([, does]) => does.every).map(([name]) => name), "reports.clear"])
  ends.push(() => pair.end())
  await pair.begin()
  await pair.company(company ??= (await said([stands.stand, "company"])).split("\n"))
  begun ??= pair.first
  for (const [step, came] of pair.first) for (const one of came.differs) { const it = `the company is made: ${mark(step, one)}`, there = found.get(it); if (there) there.times++; else found.set(it, { mark: it, step, before: [], one, times: 1, came, few: [step] }) }
  return { pair, end: async () => { await pair.end(); await postgres.end() } }
}
let company: string[] | undefined, begun: Pair["first"] | undefined
/** What is each server's own, such as how many bytes its database takes. */
const OWN = /^production\.look · answers#\.(bytes|backup)/
/** How long each operation took, for how many of them. */
const times = new Map<string, { n: number; all: number; old: number; new: number }>()
const ends: (() => Promise<void>)[] = []
let over = false
const stop = async (code: number) => { if (!over) { over = true; await Promise.all(ends.map((one) => one().catch(() => {}))); rmSync(folder, { recursive: true, force: true }) } process.exit(code) }
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(signal, () => void stop(1))

/** A day in one area. */
async function day(pair: Pair, { area, part }: { area: string; part: number }, all: Seen, types: Types): Promise<number> {
  // What this day itself has met says where it goes next, so that it is the same day whoever else is at work.
  const seen = new Seen(book, types), chance = new Chance(`${seed} ${area} ${part}`), work = new Work(chance, pair.old, book, types, area, seen.all), until = performance.now() + seconds * 1000
  const own = book.areas[area].does.filter((one) => book.does[one].open !== "Inside" && types.does.has(one) && !["find", "total", "beside", "search", "change", "undo", "erase", "changes", "timeline", "member.leave", "person.erase"].includes(one))
  let before: Step[] = [], count = 0
  await work.looks()
  const take = async (step: Step, came: Came) => {
    count++
    const what = step.call?.steps.map((one) => one.do).join(" ") ?? "a door", spent = times.get(what) ?? { n: 0, all: 0, old: 0, new: 0 }
    times.set(what, { n: spent.n + 1, all: spent.all + came.ms, old: spent.old + (came.old?.ms ?? 0), new: spent.new + (came.new?.ms ?? 0) })
    seen.takes(step, came)
    if (came.lines.length) work.learns(came.lines as never, step.who)
    came.differs = came.differs.filter((one) => !OWN.test(mark(step, one)))
    // Where the ids of a kind are each server's own, nobody can say what comes after one of them.
    const cut = step.call?.steps.length === 1 && (step.call.steps[0].do === "beside" ? (step.call.steps[0].with as any).list?.kind : step.call.steps[0].do === "find" && ((step.call.steps[0].with as any).after || (step.call.steps[0].with as any).skip || (step.call.steps[0].with as any).limit) ? (step.call.steps[0].with as any).kind : undefined)
    if (cut && came.differs.length && work.ids(cut).some((id) => pair.match.own(id))) return
    if (!came.differs.length) { if (!pair.looks(step) || step.as) before.push(step); return }
    for (const one of came.differs) { const it = mark(step, one), there = found.get(it); if (there) there.times++; else found.set(it, { mark: it, step, before: [...before], one, times: 1, came }) }
    // After something was written in two ways nothing that follows says anything.
    if (!pair.looks(step)) { before = []; await pair.again(); await work.looks() }
  }
  /** Does it, and when even I am refused afterwards, that is a finding like others. */
  const go = async (step: Step): Promise<void> => {
    let came: Came
    try { came = await pair.does(step) } catch (e) {
      const it = `the trial itself broke off: ${String(e).slice(0, 200)}`
      if (!found.has(it)) found.set(it, { mark: it, step, before: [...before], one: { at: "", old: undefined, new: undefined }, times: 1 })
      before = []; await pair.again(); await work.looks()
      return
    }
    if (came.missing) found.set(`${area} ${came.missing}`, { mark: `A step of ${area} has nothing to go on: ${came.missing}`, step, before: [...before], one: { at: "", old: undefined, new: undefined }, times: 1 })
    else await take(step, came)
  }
  for (const [i, flow] of (flows[area] ?? []).entries()) if (i % Math.max(1, Math.floor(many / areas.length)) === part) for (const step of await flow(work)) await go(step)
  while (performance.now() < until && !over) {
    const passed = await pair.minute()
    if (passed) await take({ who: "time", later: 0, about: "a minute passes" }, passed)
    // Those that only look go together, as they do when a page opens.
    const looks: Step[] = []; let writes: Step | undefined
    while (looks.length < 6 && !writes) { const step = await work.next(own); if (!step) continue; if (pair.looks(step)) looks.push(step); else writes = step }
    await Promise.all(looks.map(go))
    if (writes) await go(writes)
  }
  for (const [what, one] of pair.match.notes) { const all = notes.get(what); if (all) all.times += one.times; else notes.set(what, { ...one }) }
  for (const one of seen.all) all.all.add(one)
  return count
}

/** The fewest steps after which it still shows, and then the least that has to be in the last one. */
async function fewest(pair: Pair, it: Found): Promise<void> {
  const until = performance.now() + (args.includes("--quick") ? 10_000 : 45_000)
  let last = it.step
  const shows = async (before: Step[], step: Step, fresh = true): Promise<boolean> => {
    if (fresh) { await pair.again(); for (const one of before) await pair.does(one) }
    const came = await pair.does(step)
    const same = came.differs.some((one) => mark(step, one).split(" · ").slice(1).join() === it.mark.split(" · ").slice(1).join())
    if (same) it.came = came
    return same
  }
  const needed = (all: Step[], step: Step): Step[] => { const names = new Set(needs(step)), out: Step[] = []; for (const one of [...all].reverse()) if (one.as && names.has(one.as)) { out.unshift(one); for (const name of needs(one)) names.add(name) } return out }
  let few = needed(it.before, last)
  if (!(await shows(few, last))) {
    few = it.before
    if (!(await shows(few, last))) { it.few = undefined; return }
    for (let size = Math.ceil(few.length / 2); size >= 1 && performance.now() < until; size = size === 1 ? 0 : Math.ceil(size / 2)) {
      for (let at = 0; at < few.length && performance.now() < until; ) { const less = [...few.slice(0, at), ...few.slice(at + size)]; if (await shows(less, last)) few = less; else at += size }
    }
  }
  // One that only looks can be asked again and again, and others begin from the beginning.
  const looks = pair.looks(last)
  if (looks) await shows(few, last)
  for (let went = true; went && performance.now() < until; ) {
    went = false
    for (const less of smaller(last)) { if (performance.now() > until) break; if (await shows(few, less, !looks)) { last = less; went = true; break } }
  }
  await shows(few, last)
  it.few = [...few, last]
}
/** The same step with one thing less in it. */
function* smaller(step: Step): Generator<Step> {
  if (!step.call) return
  const paths: (string | number)[][] = []
  const walk = (value: unknown, path: (string | number)[]) => {
    if (Array.isArray(value)) value.forEach((one, i) => { if (value.length > 1) paths.push([...path, i]); walk(one, [...path, i]) })
    else if (value && typeof value === "object") for (const [name, one] of Object.entries(value)) { if (!["do", "kind", "with", "make", "id"].includes(name)) paths.push([...path, name]); walk(one, [...path, name]) }
  }
  walk(step.call.steps, []); for (const name of ["preview", "through", "part_of"] as const) if (step.call[name]) paths.unshift([name])
  for (const path of paths) {
    const less = structuredClone(step) as any
    let at = path.length === 1 && typeof path[0] === "string" ? less.call : less.call.steps
    for (const part of path.slice(0, -1)) at = at[part]
    if (Array.isArray(at)) at.splice(path.at(-1) as number, 1); else delete at[path.at(-1)!]
    yield less
  }
}

const tried = new Set<Found>()
try {
  const types = new Types(await said([`${await image(book.commit)}/scope`, "types"]))
  const seen = new Seen(book, types), left = [...tasks]
  let steps = 0
  if (replay) {
    const { pair, end } = await start("again"), [flow, at = "0"] = replay.split(":")
    const all: Step[] = flows[flow] ? await flows[flow][Number(at)](await (async () => { const work = new Work(new Chance(seed), pair.old, book, types, flow); await work.looks(); return work })()) : JSON.parse(readFileSync(replay, "utf8"))
    for (const step of all) { const came = await pair.does(step); console.log(`${step.who} ${shown(step.call?.steps ?? step.visit ?? step, 300)}\n   ${came.missing ?? `${came.old?.status ?? ""} ${came.old?.head.location ?? ""} ${shown(came.old?.body, 1500)}`}`); for (const one of came.differs) console.log(`   DIFFERS at ${one.at}: ${shown(one.old)}\n   and ${shown(one.new)} ${one.why ?? ""}`) }
    if (args.includes("--letters")) console.log((await pair.old.tell("letters") as { raw: string }[]).map((one) => one.raw).join("\n=====\n"))
    await end()
    await stop(0)
  }
  await Promise.all(Array.from({ length: Math.min(many, tasks.length) }, async (_, i) => {
    const { pair, end } = await start(`p${i}`)
    for (let task = left.shift(), first = true; task && !over; task = left.shift(), first = false) {
      if (!first) await pair.again()
      const n = await day(pair, task, seen, types)
      steps += n
      if (areas.length > 1) console.log(`${task.area}: ${n} steps`)
    }
    // Whoever is done first begins to look for the fewest steps.
    for (;;) { const it = [...found.values()].find((one) => one.few === undefined && !tried.has(one)); if (!it || tried.size >= (args.includes("--quick") ? 2 : 40)) break; tried.add(it); if (it.one.at) await fewest(pair, it).catch((e) => console.log(`${it.mark}: ${e}`)) }
    await end()
  }))
  const all = [...found.values()].sort((x, y) => (x.few?.length ?? 99) - (y.few?.length ?? 99))
  all.forEach((it, i) => {
    const file = `${out}/${i + 1}.json`
    writeFileSync(file, JSON.stringify(it.few ?? [...it.before, it.step], null, 1))
    const one = it.came?.differs.find((one) => mark(it.step, one).split(" · ")[1] === it.mark.split(" · ")[1]) ?? it.one
    console.log(`\n${i + 1}. ${it.mark}  (${it.times} times, ${it.few ? `shown by ${it.few.length} step${it.few.length > 1 ? "s" : ""}` : `not shown again by itself, ${it.before.length} steps before it`})`)
    for (const step of (it.few ?? [it.step]).slice(-4)) console.log(`   ${step.who}: ${shown(step.call ? { ...step.call, id: undefined } : (step.visit ?? step.signs ?? step.world ?? `${step.later} s later`), 500)}`)
    console.log(`   at ${one.at}: old ${shown(one.old, 300)}\n   ${" ".repeat(one.at.length + 4)}new ${shown(one.new, 300)}`)
  })
  for (const [step, came] of begun ?? []) seen.takes(step, came)
  const missing = seen.missing(areas, never), total = (name: string) => missing[name].length
  writeFileSync(`${out}/never-met.json`, JSON.stringify(missing, null, 1)); writeFileSync(`${out}/met.json`, JSON.stringify([...seen.all].sort(), null, 1)); writeFileSync(`${out}/notes.json`, JSON.stringify(Object.fromEntries(notes), null, 1))
  console.log(`\n${steps} steps in ${Math.round((performance.now() - began) / 1000)} s, seed ${seed}. ${found.size ? `${found.size} differences, in .look/same` : "Everything was the same"}.`)
  console.log(`Never met: ${Object.keys(missing).map((name) => `${total(name)} ${name}`).join(", ")}. The list is .look/same/never-met.json.`)
  const slow = [...times].filter(([, one]) => one.n > 4).sort(([, x], [, y]) => y.all - x.all).slice(0, args.includes("--times") ? 40 : 0)
  for (const [what, one] of slow) console.log(`${what}: ${one.n} times, ${Math.round(one.all / one.n)} ms with all that is looked at, ${Math.round(one.old / one.n)} in the old one and ${Math.round(one.new / one.n)} in the new one`)
  if (notes.size) console.log(`Differs and does not count: ${[...notes].map(([what, one]) => `${what} (${one.times}, first at ${shown(one.first, 90)})`).join("; ")}.`)
  await stop(found.size ? 1 : 0)
} catch (e) { console.error(e); await stop(2) }
