// What a trial has met and what it never has: operations, fields, doors and the words of refusals. The list of what is missing is to be empty.
import { fits, type Book } from "./book.ts"
import type { Came, Step } from "./pair.ts"
import type { Types } from "./types.ts"

/** Doors that only say that nothing is behind them any more. */
const SHUT = /^\/(mcp|graphql|metadata|rest\/|marketing\/\*|platform\/\*|scope\/|s\/|admin-panel\/)/

export class Seen {
  readonly all = new Set<string>()
  private readonly patterns: [RegExp, string, string][]
  constructor(readonly book: Book, readonly types: Types) { this.patterns = book.refusals.map((one) => [fits(one.words), `refusal ${one.words}`, one.area]) }

  /** Only what both have done alike counts. */
  takes(step: Step, came: Came) {
    if (came.differs.length || came.missing) return
    for (const line of came.lines) {
      for (const [name, value] of Object.entries(line.now ?? {})) if (value !== null) this.all.add(`written ${line.kind}.${name}`)
    }
    if (came.old) this.refused(came.old.body)
    if (step.visit && came.old) { this.all.add(`door ${step.visit.method} ${step.visit.path} ${came.old.status}`) }
    if (step.call && came.old?.status === 200) {
      const answers = (came.old.body as { answers: unknown[] }).answers
      step.call.steps.forEach((one, i) => {
        this.all.add(`does ${one.do}`); this.all.add(`as ${step.who} ${one.do}`)
        const does = this.types.does.get(one.do)
        if (does) { this.types.held(does.with, one.with, this.all); this.types.held(does.gives, answers[i], this.all) }
        const kind = (one.with as any)?.kind
        if (one.do === "find") for (const row of (answers[i] as any).rows) for (const [name, value] of Object.entries(row)) if (value !== null && value !== undefined && !(typeof value === "object" && "count" in value! && value.count === 0)) this.all.add(`read ${kind}.${name}`)
      })
    }
  }
  private refused(body: unknown) {
    const text = JSON.stringify(body ?? "")
    if (!/sentence|"(sorry|refused|held|why|no_sending|no_reading|stops)"/.test(text)) return
    for (const [, said] of text.matchAll(/"((?:[^"\\]|\\.){8,})"/g)) { const words = JSON.parse(`"${said}"`); for (const [pattern, name] of this.patterns) if (!this.all.has(name) && pattern.test(words)) this.all.add(name) }
  }
  /** A job that could not be done says why in the list of jobs, and history says what followed. */
  hears(texts: string[]) { for (const words of texts) for (const [pattern, name] of this.patterns) if (pattern.test(words)) this.all.add(name) }

  /** What is never met, of these areas. */
  missing(areas: string[], never: Record<string, string>): Record<string, string[]> {
    const of = (area: string) => areas.includes(area), out: Record<string, string[]> = { operations: [], doors: [], "fields never read": [], "fields never written": [], "parts of questions and answers": [], refusals: [] }
    for (const [name, does] of Object.entries(this.book.does)) if (of(does.area) && does.open !== "Inside" && !this.all.has(`does ${name}`)) out.operations.push(name)
    for (const area of areas) for (const door of this.book.areas[area].doors) {
      const [method, path] = door.split(" "), like = new RegExp(`^door ${method} ${path.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\w+\}/g, "[^/?]+").replace("/\\*rest", "/.+")}(\\?\\S*)? ${SHUT.test(path) ? "4" : "[23]"}`)
      if (![...this.all].some((one) => like.test(one))) out.doors.push(door)
    }
    for (const [name, field] of Object.entries(this.book.fields)) {
      if (!of(field.area)) continue
      if (!this.all.has(`read ${name}`) && field.type !== "secret") out["fields never read"].push(name)
      if (!field.figure && !this.all.has(`written ${name}`)) out["fields never written"].push(name)
    }
    const parts = new Set<string>()
    for (const [name, does] of this.types.does) if (of(this.book.does[name]?.area)) { this.types.all(does.with, parts); this.types.all(does.gives, parts) }
    out["parts of questions and answers"] = [...parts].filter((one) => !this.all.has(one)).sort()
    for (const one of this.book.refusals) if (of(one.area) && !this.all.has(`refusal ${one.words}`)) out.refusals.push(`${one.at} ${one.words}`)
    for (const name of Object.keys(out)) out[name] = [...new Set(out[name])].filter((one) => !Object.keys(never).some((it) => one.includes(it)))
    return out
  }
}
