// A step may need what an earlier one was answered, such as the seal of a mail that was reviewed. It says so by name, and each side fills in
// what it said itself: `«review:body.answers.0.seal»`, and with more after a line `«letters:-1.raw|/token=(\w+)/»`.
import { createHash, createHmac } from "node:crypto"

export type Kept = Map<string, unknown>
const REF = /«([^:»]+):([^|»]*)((?:\|[^»]+)?)»/g

/** What an authenticator app shows for a secret, now or so many half minutes on. */
export function digits(secret: string, on = 0, now = Date.now()) {
  const bits = [...secret.replace(/[\s=]/g, "").toUpperCase()].map((one) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(one).toString(2).padStart(5, "0")).join("")
  const step = Buffer.alloc(8); step.writeBigUInt64BE(BigInt(Math.floor(now / 30_000) + on))
  const mark = createHmac("sha1", Buffer.from(bits.match(/.{8}/g)!.map((one) => parseInt(one, 2)))).update(step).digest(), at = mark[19] & 15
  return String((mark.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0")
}

function found(kept: Kept, name: string, path: string, more: string, now: number): unknown {
  let value = kept.get(name)
  for (const part of path.split(".").filter(Boolean)) value = Array.isArray(value) ? value.at(Number(part)) : (value as Record<string, unknown> | undefined)?.[part]
  for (const one of more.split("|").filter(Boolean)) {
    const text = typeof value === "string" ? value : JSON.stringify(value) ?? ""
    if (one.startsWith("/")) value = text.match(new RegExp(one.slice(1, one.lastIndexOf("/")), "s"))?.[1]
    else if (one.startsWith("totp")) value = digits(text, Number(one.slice(4) || 0), now)
    else if (one === "sha256") value = createHash("sha256").update(text).digest("hex")
    else if (one === "open") value = decodeURIComponent(text.replaceAll("+", " "))
    else if (one === "mail") value = text.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    else if (one === "base64") value = Buffer.from(text, "base64").toString()
    else if (one === "path") value = text.replace(/^https?:\/\/[^/]+/, "")
    else throw new Error(`Nobody knows what |${one} does.`)
  }
  return value
}

/** The same with everything filled in. What is not there is said, since a step without it would try something else. */
export function filled<T>(value: T, kept: Kept, now = Date.now()): T {
  if (typeof value === "string") {
    const whole = value.match(/^«([^:»]+):([^|»]*)((?:\|[^»]+)?)»$/)
    if (whole) { const one = found(kept, whole[1], whole[2], whole[3], now); if (one === undefined) throw new Missing(value); return structuredClone(one) as T }
    return value.replace(REF, (all, name, path, more) => { const one = found(kept, name, path, more, now); if (one === undefined) throw new Missing(all); return String(one) }) as T
  }
  if (Array.isArray(value)) return value.map((one) => filled(one, kept, now)) as T
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name, one]) => [name, filled(one, kept, now)])) as T
  return value
}
export class Missing extends Error { constructor(readonly what: string) { super(`There is no ${what} yet.`) } }

/** The names that a step needs. */
export const needs = (step: unknown): string[] => [...new Set([...JSON.stringify(step).matchAll(REF)].map(([, name]) => name))]
