// Small words with which a flow says what is done. The pretended company's records have ids that say what they are, see stand/company.blood.
import { createHash } from "node:crypto"
import { named, type Step } from "./pair.ts"
import type { Work } from "./work.ts"

export type Flow = (work: Work) => Step[] | Promise<Step[]>

export const its = (kind: string, n: number) => `0a0b0c0d-0000-4000-8${kind}-${String(n).padStart(12, "0")}`
export const MEMBER = "001", TASK = "00a", PERSON = "00b", COMPANY = "00c", DEAL = "00d", NOTE = "00e", OPENING = "010", APPLICATION = "011", LIST = "012", FORM = "013"
export const [ADMIN, SELLER, COLLEAGUE, RECRUITER, MARKETER] = [0, 1, 2, 3, 4].map((n) => its(MEMBER, n))
let count = 0
/** One operation, with an id that is the same in the same trial. */
export const does = (who: string, name: string, input: unknown = {}, more: Partial<Step> & { preview?: boolean; expect?: string; id?: string; part_of?: string; through?: string } = {}): Step => {
  const { preview, expect, id, part_of, through, ...rest } = more
  return { who, call: { id: id ?? named(`${name} ${count++}`), steps: [{ do: name, with: input }], ...(preview ? { preview } : {}), ...(expect ? { expect } : {}), ...(part_of ? { part_of } : {}), ...(through ? { through } : {}) }, ...rest }
}
export const make = (who: string, kind: string, id: string, set: object, more = {}) => does(who, "change", { changes: [{ kind, id, make: true, set }] }, more)
export const set = (who: string, kind: string, id: string, set: object, more = {}) => does(who, "change", { changes: [{ kind, id, set }] }, more)
export const trash = (who: string, kind: string, id: string, trash = true) => does(who, "change", { changes: [{ kind, id, trash }] })
export const get = (path: string, more: Partial<Step> & { head?: Record<string, string>; enters?: string } = {}): Step => { const { head, enters, ...rest } = more; return { who: "nobody", visit: { method: "GET", path, ...(head ? { head } : {}), ...(enters ? { enters } : {}) }, ...rest } }
export const post = (path: string, body: unknown, more: Partial<Step> & { head?: Record<string, string>; enters?: string; method?: string; base64?: boolean } = {}): Step => {
  const { head, enters, method, base64, ...rest } = more
  return { who: "nobody", visit: { method: method ?? "POST", path, body: typeof body === "string" ? body : JSON.stringify(body), head: { ...(typeof body === "string" ? {} : { "content-type": "application/json" }), ...head }, ...(enters ? { enters } : {}), ...(base64 ? { base64 } : {}) }, ...rest }
}
export const sha = (text: string | Buffer) => createHash("sha256").update(text).digest("hex")
export const form = (fields: Record<string, string>) => new URLSearchParams(fields).toString()
/** What the setting is called by its id, which is made of its name and so the same everywhere. */
export const setting = (work: Work, name: string) => [...work.rows.get("setting")!.values()].find((one) => one.name === name)!.id as string
export const FORM_TYPE = { "content-type": "application/x-www-form-urlencoded" }
