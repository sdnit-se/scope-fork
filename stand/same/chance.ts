// What a number decides. The same number decides the same.
export class Chance {
  private state: number
  constructor(seed: number | string) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); this.state = h >>> 0 }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  below(n: number) { return Math.floor(this.next() * n) }
  between(from: number, to: number) { return from + this.below(to - from + 1) }
  /** Once in so many times. */
  once(n: number) { return this.next() < 1 / n }
  one<T>(all: readonly T[]): T { return all[this.below(all.length)] }
  some<T>(all: readonly T[], most: number): T[] { const rest = [...all], out: T[] = []; for (let n = Math.min(most, rest.length); n > 0; n--) out.push(rest.splice(this.below(rest.length), 1)[0]); return out }
  /** One of several, the first number of each says how often. */
  weighed<T>(all: readonly (readonly [number, T])[]): T {
    let at = this.next() * all.reduce((sum, [n]) => sum + n, 0)
    for (const [n, one] of all) if ((at -= n) < 0) return one
    return all[all.length - 1][1]
  }
  id() { const hex = () => this.below(65536).toString(16).padStart(4, "0"); return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-8${hex().slice(1)}-${hex()}${hex()}${hex()}` }
}
