// The types that the server prints for the screens, as something to make questions from and to read answers with.

export interface Prop { name: string; type: string; optional: boolean }
export class Types {
  readonly rows = new Map<string, Prop[]>()
  readonly choices = new Map<string, string[]>()
  readonly does = new Map<string, { with: string; gives: string; writes: boolean }>()

  constructor(text: string) {
    for (const [, name, inside] of text.matchAll(/^export interface (\w+) \{\n([^]*?)^\}/gm)) {
      if (name === "Operations") { for (const [, does, takes, gives, writes] of inside.matchAll(/^ {2}"([^"]+)": \{ with: (.+?), gives: (.+?), writes: (true|false) \}/gm)) this.does.set(does, { with: takes, gives, writes: writes === "true" }) } else if (name !== "Kinds") this.rows.set(name, [...inside.matchAll(/^ {2}(\w+)(\??): (.+)$/gm)].map(([, name, may, type]) => ({ name, optional: may === "?", type })))
    }
    for (const [, name, all] of text.matchAll(/^export type (\w+) = ((?:\| "[^"]*" ?)+)$/gm)) this.choices.set(name, [...all.matchAll(/"([^"]*)"/g)].map(([, one]) => one))
  }

  /** The names of all that a value holds something in, such as `MailBegun.senders`. */
  held(type: string, value: unknown, out: Set<string>) {
    if (value === null || value === undefined) return
    const plain = type.replace(/ \| null$/, ""), many = plain.match(/^Array<(.+)>$/)
    if (many) { if (Array.isArray(value)) for (const one of value) this.held(many[1], one, out); return }
    for (const prop of this.rows.get(plain) ?? []) {
      const inside = (value as Record<string, unknown>)[prop.name]
      if (inside === null || inside === undefined || (Array.isArray(inside) && !inside.length)) continue
      out.add(`${plain}.${prop.name}`)
      this.held(prop.type, inside, out)
    }
  }

  /** Everything that can stand in a type, by the same names. */
  all(type: string, out = new Set<string>()): Set<string> {
    const plain = type.replace(/ \| null$/, "").replace(/^Array<(.+)>$/, "$1").replace(/ \| null$/, "")
    for (const prop of this.rows.get(plain) ?? []) {
      const name = `${plain}.${prop.name}`
      if (out.has(name)) continue
      out.add(name)
      this.all(prop.type, out)
    }
    return out
  }
}
