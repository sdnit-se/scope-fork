// What nobody finds by chance: things that need a signature, a letter that came, or several steps one after the other.
import type { Step } from "./pair.ts"
import type { Work } from "./work.ts"

export type Flow = (work: Work) => Step[] | Promise<Step[]>
export const flows: Record<string, Flow[]> = {}
