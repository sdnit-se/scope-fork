// What TypeScript has to let through: a view, a page and a field's choices, which are data, and links, which are written as an id alone.
import { scope } from "./live.ts"
export const a = () => scope.make("view", { name: "Mine", looks: "table", ask: { kind: "deal", where: { field: "owner", is: "me" } }, columns: [{ field: "amount", width: 120, total: "sum" }], owner: "x" })
export const b = () => scope.make("page", { sort: "dashboard", layout: { tabs: [{ title: "Contacts", blocks: [] }] } })
export const c = () => scope.set("field", "x", { choices: [{ is: "won", words: "Won", color: "green", usual: true }], shown: { decimals: 0, as: "percent" } })
export const d = () => scope.set("person", "x", { company: "y", known_as: ["customer"], more_emails: ["kim@example.test"], picked: null })
export const e = () => scope.make("setting", { name: "kleer.key", secret: "a word" }).then(() => scope.set("setting", "x", { secret: null }))
export const f = () => scope.find("person", { fields: ["name"], where: { words: "kim" } }).then(({ rows }) => rows[0].matched?.map((one) => `${one.field}: ${one.quote}`))
