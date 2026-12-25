#!/usr/bin/env bun
// What a day has shown, held against the same day in the old program, and the list of what does not hold.
//
//     bun stand/day/open.ts FOLDER [THE OLD ONE'S]     reads what day.ts has left in a folder again, and writes open.md beside this
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { screens, stored, UNKNOWN, type Change } from "./compare.ts"

/** What somebody did and what came of it. `reloaded` is what the page said when it had been loaded again, if it was wrong before, `asked` how often their page asked the
 * server for what, and `others` how often everybody else's open pages did meanwhile. */
export interface Done { step: string; part: string; stuck?: string; screen: string; reloaded?: string; stored: Change[]; ms: number; asked?: Record<string, number>; others?: Record<string, number> }
export interface Day { began: number; steps: Done[] }

/** Where the menu is what somebody looks at. */
const menu = (step: string) => /signs in$|folder of the menu$|at \/settings\/profile$/.test(step)

/** `names` leads from the ids that came on the old side to those here, and grows from step to step. */
export function differs(then: Done, it: Done, names: Map<string, string>, began: [number, number]) {
  const none = !!(then.stuck || it.stuck) || UNKNOWN.some(([page]) => page.test(it.step))
  return { screen: none ? [] : screens(then.screen, it.screen, menu(it.step), it.step), reloaded: none || it.reloaded === undefined ? undefined : screens(then.screen, it.reloaded, menu(it.step), it.step), stored: stored(then.stored, it.stored, names, began, it.step) }
}

/** What there is to say about a step: whether it holds, and what does not. */
function judged(it: Done, then: Done | undefined, names: Map<string, string>, began: [number, number]) {
  if (it.stuck) return { mark: "STUCK", lines: [`stuck: ${it.stuck}`] }
  if (!then) return { mark: "ok", lines: [] }
  const { screen, reloaded, stored } = differs(then, it, names, began), left = reloaded ?? screen, lines = [...left, ...stored.map((line) => `stored: ${line}`)]
  if (lines.length) return { mark: "DIFFERENT", lines }
  return screen.length ? { mark: "RELOADED", lines: ["It is right only when the page has been loaded again.", ...screen] } : { mark: "ok", lines: [] }
}

/** `usual` is what there is to say about it on main, which is left out, also with other numbers, since those hang on what was done before. `more`
 * is whether anything is left. */
export function says_so(it: Done, then: Done | undefined, names: Map<string, string>, began: [number, number], usual?: string[]) {
  const { mark, lines } = judged(it, then, names, began), bare = (line: string) => line.replace(/\d+/g, "0")
  const without = (some: string[], others: string[]) => some.filter((line) => !others.some((one) => bare(one) === bare(line))), left = without(lines, usual ?? []), gone = without(usual ?? [], lines)
  const said = [`${(usual && !left.length && !gone.length ? "AS MAIN" : mark).padEnd(9)} ${it.step}  ${then ? `${then.ms} → ` : ""}${it.ms} ms`, ...left.slice(0, 16).map((line) => `    ${line.slice(0, 260)}`), ...gone.slice(0, 16).map((line) => `    no longer: ${line.slice(0, 260)}`)].join("\n")
  return { said, more: !!usual && left.length + gone.length > 0 }
}

export const each = (day: Day, other: Day | undefined) => {
  const names = new Map<string, string>()
  return day.steps.map((it) => { const then = other?.steps.find((one) => one.step === it.step); return { it, then, ...judged(it, then, names, [other?.began ?? day.began, day.began]) } })
}
export const holds = (day: Day, other: Day | undefined) => each(day, other).filter((one) => one.mark === "ok").length

/** Writes open.md: what does not hold, by the part of Scope that it belongs to, with the old tables that `move` leaves behind so far. */
export function list(folder: string, old = `${process.env.COMPANY ?? `${process.env.HOME}/work/company`}/day`) {
  const read = (path: string): Day | undefined => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined), root = `${import.meta.dir}/../..`
  // What a company writes in its news and its mail is its own, and this list is for everybody.
  const own = (lines: string[]) => (lines.every((line) => /^(\d+ × )?(stuck: |There is|The page|It is)/.test(line)) ? lines : [`${lines.length} lines differ, in words that are the company's own`])
  const parts = new Map<string, string[]>(), says = (part: string, what: string, all: string[], most = 8) => {
    const lines = part === "news" || part === "designer" ? own(all) : all
    const some = lines.slice(0, most).map((line) => `  - \`${line.replaceAll("`", "'").replace(/shebang\S*/gi, "…").slice(0, 220)}\``)
    parts.set(part, [...(parts.get(part) ?? []), [`- [ ] ${what}`, ...some, ...(lines.length > most ? [`  - and ${lines.length - most} more`] : [])].join("\n")])
  }
  const day = read(`${folder}/day.json`), steps = day ? each(day, read(`${old}/day.json`)) : [], walk = read(`${folder}/walk.json`), pages = walk ? each(walk, read(`${old}/walk.json`)) : []
  for (const one of steps) if (one.mark !== "ok") says(one.it.part, `The ${one.it.step}`, one.lines)
  // Much of what differs on one page does on many, so it is told once, with how many.
  for (const part of new Set(pages.map((one) => one.it.part))) {
    const mine = pages.filter((one) => one.it.part === part), wrong = mine.filter((one) => one.mark !== "ok"), many = new Map<string, number>()
    for (const one of wrong) for (const line of new Set(one.lines)) many.set(line, (many.get(line) ?? 0) + 1)
    if (wrong.length) says(part, `${wrong.length} of ${mine.length} pages say something else, such as for the ${wrong[0].it.step}`, [...many].sort((a, b) => b[1] - a[1]).map(([line, n]) => `${n} × ${line}`), 30)
  }
  const moved = `${root}/.blood/start/company/moved`, behind = new Map<string, Set<string>>()
  if (existsSync(moved)) for (const [, table, part] of readFileSync(moved, "utf8").matchAll(/^the table (\S+): (\S+) lays it, and does not yet$/gm)) behind.set(part, (behind.get(part) ?? new Set()).add(table))
  for (const [part, tables] of behind) says(part, "`move` leaves these old tables behind", [[...tables].join(", ")])
  const git = (...said: string[]) => Bun.spawnSync(["git", ...said], { cwd: root }).stdout.toString().trim(), at = git("log", "-1", "--format=%h, %s", git("merge-base", "HEAD", "origin/main")), count = (all: { mark: string }[]) => `${all.filter((one) => one.mark === "ok").length} of ${all.length}`
  writeFileSync(`${import.meta.dir}/open.md`, [`# What does not hold yet\n\nWritten by \`day.ts\` on the main of ${at}: ${count(steps)} steps hold, and ${count(pages)} pages. \`-\` is what the old program has, and \`+\` what is here instead. What is meant to be otherwise stands with its reason in \`MEANT\` in compare.ts, and no longer here.\n`,
    ...[...parts].sort(([a], [b]) => a.localeCompare(b)).map(([part, all]) => `## ${part}\n\n${all.join("\n")}\n`)].join("\n"))
}

if (import.meta.main) list(process.argv[2], process.argv[3])
