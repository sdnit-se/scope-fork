// What TypeScript has to refuse. `tsc` fails if one of these is let through.
import { scope, useFind } from "./live.ts"
// @ts-expect-error a misspelled field
export const a = () => useFind("deal", { fields: ["amuont"] })
// @ts-expect-error a choice that does not exist
export const b = () => scope.set("deal", "x", { stage: "vunnen" })
// @ts-expect-error a choice that does not exist among several
export const h = () => scope.set("person", "x", { known_as: ["customer", "friend"] })
// @ts-expect-error an input that is missing
export const c = () => scope.act("letter.settle", { letter: "x" })
// @ts-expect-error an operation that only Scope itself does
export const d = () => scope.act("letter.send", { letter: "x" })
// @ts-expect-error a kind that does not exist
export const e = () => useFind("kinds", { fields: ["id"] })
// @ts-expect-error a figure that nobody writes
export const f = () => scope.set("person", "x", { name: "Kim" })
// @ts-expect-error a field that only Scope itself fills in
export const g = () => scope.set("company", "x", { pays_after: 30 })
// @ts-expect-error a secret is read as whether there is one, and written as its text
export const i = () => scope.set("setting", "x", { secret: true })
