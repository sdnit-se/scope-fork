#!/usr/bin/env bun
// What today's Scope can do, read from its source, so that `same.ts` can say what it has never met: which area has which operations, kinds,
// fields and doors, and every sentence with which something is refused. It lies in book.json, since a trial has no source beside it.
//
//     bun stand/same/book.ts COMMIT      writes book.json from that commit of main, whose image is then what a trial calls today's Scope
import { join } from "node:path"

export interface Book {
  commit: string
  areas: Record<string, { does: string[]; kinds: string[]; more: string[]; doors: string[] }>
  does: Record<string, { how: string; open: string; every?: string; area: string }>
  fields: Record<string, { area: string; type: string; figure: boolean; closed: boolean; program: boolean }>
  settings: Record<string, string>
  refusals: { area: string; at: string; words: string }[]
}

/** The text up to the end of what is opened at `from`, strings and what stands in them passed over. */
function whole(text: string, from: number): string {
  let deep = 0
  for (let i = from; i < text.length; i++) {
    if (text[i] === '"') { i = past(text, i); continue }
    if ("([{".includes(text[i])) deep++
    if (")]}".includes(text[i]) && --deep === 0) return text.slice(from, i + 1)
  }
  return text.slice(from)
}

/** Where the string that begins at `from` ends. */
function past(text: string, from: number): number {
  const mark = text.startsWith('"""', from) ? '"""' : '"'
  for (let i = from + mark.length; i < text.length; i++) {
    if (text[i] === "\\") { i++; continue }
    if (text.startsWith("${", i)) { i += 1 + whole(text, i + 1).length - 1; continue }
    if (text.startsWith(mark, i)) return i + mark.length - 1
  }
  return text.length
}

const strings = (text: string) => {
  const out: string[] = []
  for (let i = 0; i < text.length; i++) if (text[i] === '"') { const end = past(text, i); out.push(text.slice(i + 1, end)); i = end }
  return out
}

/** A sentence in the source as a pattern: what is filled in may be anything. */
export function fits(words: string): RegExp {
  let out = ""
  for (let i = 0; i < words.length; i++) {
    if (words[i] === "\\") { out += words[++i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); continue }
    if (words[i] === "$" && words[i + 1] === "{") { i += whole(words, i + 1).length; out += "[^]*?"; continue }
    if (words[i] === "$" && /[a-z_]/.test(words[i + 1] ?? "")) { while (/[a-z_0-9]/.test(words[i + 1] ?? "")) i++; out += "[^]*?"; continue }
    out += words[i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  }
  return new RegExp(`^${out}$`)
}

if (import.meta.main) {
  const root = join(import.meta.dir, "../.."), commit = (await Bun.$`git rev-parse ${process.argv[2] ?? "origin/main"}`.cwd(root).text()).trim()
  const names = (await Bun.$`git ls-tree -r --name-only ${commit} server`.cwd(root).text()).split("\n").filter((one) => /^server\/\w+\/.*\.blood$/.test(one) && !one.endsWith("_tests.blood"))
  const book: Book = { commit, areas: {}, does: {}, fields: {}, settings: {}, refusals: [] }
  for (const name of names) {
    const text = (await Bun.$`git show ${`${commit}:${name}`}`.cwd(root).text()).split("\n").map((one) => (/^\s*\/\//.test(one) ? "" : one)).join("\n")
    const area = name.split("/")[1].replace(/^base$|\.blood$/, "ground")
    const its = (book.areas[area] ??= { does: [], kinds: [], more: [], doors: [] })
    let kind = "", several: string[] = []
    for (const found of text.matchAll(/\bb\.(kind|more|field|setting|reads|writes|asks|sends|door)\(/g)) {
      const all = whole(text, found.index + found[0].length - 1), said = strings(all), of = found[1]
      if (of === "kind") { kind = said[0]; several = [kind]; its.kinds.push(kind) }
      // A field may be named for several kinds at once: `for kind in ["person", "member"] { b.more(kind)`.
      if (of === "more") { several = said.length ? said : strings(text.slice(0, found.index).match(/for \w+ in (\[[^\]]*\]) \{[^{}]*$/)?.[1] ?? ""); kind = several[0]; its.more.push(...several) }
      if (of === "field") {
        const line = all.replace(/"(?:[^"\\]|\\.)*"/g, '""')
        for (const its of said[0].includes("$") ? [] : several) book.fields[`${its}.${said[0]}`] = { area, type: (all.match(/,\s*\.([A-Z]\w*)/)?.[1] ?? "").toLowerCase(), figure: /\bformula:/.test(line), closed: /\bclosed: true/.test(line), program: /\bprogram: true/.test(line) }
      }
      if (of === "setting") book.settings[said[0]] = area
      if (/reads|writes|asks|sends/.test(of)) {
        its.does.push(said[0])
        book.does[said[0]] = { how: of, open: all.match(/\bopen: \.(\w+)/)?.[1] ?? "Everybody", area, ...(/\bevery: "/.test(all) ? { every: all.match(/\bevery: "([^"]*)"/)![1] } : {}) }
      }
      if (of === "door") {
        // As the fields: a door may be named for several addresses or methods, in the loops around it.
        const line = text.slice(text.lastIndexOf("\n", found.index) + 1, found.index), before = /^\s*$/.test(line) ? text.slice(0, found.index).split("\n").slice(-4).join("\n") : line, args = all.slice(1, -1).split(/,\s*(?=(?:[^"]*"[^"]*")*[^"]*$)/)
        const loop = (name: string) => strings(before.match(new RegExp(`for ${name} in (\\[[^\\]]*\\])`))?.[1] ?? "")
        const those = (one: string) => (one.startsWith('"') ? strings(one) : loop(one)).flatMap((one) => (one.startsWith("$PICTURES") ? [one.replace("$PICTURES", "/platform/api/mail/assets")] : one.startsWith("$") ? loop(one.match(/^\$(\w+)/)![1]).map((it) => one.replace(/^\$\w+/, it)) : [one]))
        for (const method of those(args[0])) for (const path of those(args[1])) its.doors.push(`${method} ${path}`)
      }
    }
    // Every text in a refusal that is a sentence, and the reasons that a line before it puts in a name.
    const sentences = new Set<string>()
    for (const found of text.matchAll(/\bRefusal(?:\.(?:new|on)\(| \{)|\b(?:let|=>) (?:why|not|no|sentence|closed|gone|sorry)\b[^\n]*= |MESSAGE = /g)) {
      const from = found.index + found[0].length - 1
      const all = /[({]$/.test(found[0]) ? whole(text, from) : text.slice(from, text.indexOf("\n", from))
      for (const one of strings(all)) if (/ .*[.!?]$/.test(one)) sentences.add(one)
    }
    for (const found of text.matchAll(/COMMENT ON [^']*? IS '((?:[^']|'')+)'/g)) sentences.add(found[1].replaceAll("''", "'"))
    for (const words of sentences) { const at = text.indexOf(words); book.refusals.push({ area, at: `${name.replace("server/", "")}:${text.slice(0, at).split("\n").length}`, words }) }
  }
  await Bun.write(join(import.meta.dir, "book.json"), `${JSON.stringify(book, null, 1)}\n`)
  console.log(`${Object.keys(book.areas).length} areas, ${Object.keys(book.does).length} operations, ${Object.keys(book.fields).length} fields, ${book.refusals.length} refusals`)
}
