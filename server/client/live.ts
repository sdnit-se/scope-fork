// All a screen needs beside the generated file. Reading and hearing are one thing: an answer stays true until the screen closes.
import { useEffect, useMemo, useState } from "react"
import { connect, Refused, type Find, type Id, type Kinds, type Total, type Values } from "./scope.ts"
import { standing } from "./standing.ts"

export * from "./scope.ts"
export * from "./standing.ts"
export const scope = connect()
/** Why something came to nothing, in the language of whoever reads. */
export const sentence = (e: unknown) => (e instanceof Refused ? e.message : Refused.says("Scope cannot be reached. Try again."))

/**
 * The answer to a question, which is another one when `key` is. While somebody has their hands on the screen it stands as it did, or as `asStood`
 * makes it of that and the new one. `takes` is given each one before it shows.
 */
export function useAnswer<T extends { rests: string[] }>(ask: () => Promise<T>, key: string, asStood?: (stood: T, now: T) => T, takes?: (answer: T) => void) {
  const [now, show] = useState<{ answer?: T; sorry?: string }>({})
  const { hear, leave } = useMemo(() => standing<T>((answer) => { takes?.(answer); show({ answer }) }, asStood), [key])
  useEffect(() => leave, [leave])
  // What has been closed to whoever looks goes from their screen too. When nobody answers, what was there stays.
  useEffect(() => scope.watch(ask, hear, (e) => show(({ answer }) => ({ answer: e instanceof Refused && ["forbidden", "unknown"].includes(e.refusal.code) ? undefined : answer, sorry: sentence(e) }))), [hear])
  return now
}

/** Rows of a kind, with exactly the fields asked for. */
export function useFind<K extends keyof Kinds & string, const F extends keyof Kinds[K] & string>(kind: K, ask: Omit<Find, "kind" | "fields"> & { fields: F[] }) {
  return useAnswer(() => scope.find(kind, ask), JSON.stringify([kind, ask])).answer?.rows
}

/** Counts and sums: a board's columns, the figures under a list, a chart. */
export function useTotal(ask: Total) {
  return useAnswer(() => scope.act("total", ask).then((a) => a.answer), JSON.stringify(ask)).answer?.groups as Record<string, unknown>[] | undefined
}

/** A value edited where it is shown. It shows at once, and goes back with a sentence when it is refused or a colleague was first. */
export function useEdit<K extends keyof Kinds & string, F extends keyof Values<K> & string>(kind: K, id: Id, field: F, value: Values<K>[F]) {
  const [typed, type] = useState<{ value: Values<K>[F]; from: Values<K>[F] }>()
  const [sorry, say] = useState<string>()
  const save = async (next: Values<K>[F]) => {
    type({ value: next, from: value })
    const one = (v: Values<K>[F]) => ({ [field]: v }) as unknown as Values<K>
    await scope.set(kind, id, one(next), one(value)).then(() => say(undefined), (e) => say(sentence(e)))
    type(undefined)
  }
  return { value: typed ? typed.value : value, save, sorry }
}
