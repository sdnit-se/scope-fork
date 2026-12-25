// Today's Scope with one fault made on purpose, to see that the trial finds it. `./same teeth` makes each of them.
import type { Subprocess } from "bun"
import { root, wait, type Place, type Program } from "./side.ts"

type Json = any
const answers = (body: Json, does: (one: Json) => void) => { if (Array.isArray(body?.answers)) body.answers.forEach(does); return body }
const rows = (body: Json, does: (all: Json[]) => void) => answers(body, (one) => { if (Array.isArray(one?.rows)) does(one.rows) })

/** The faults that a program may well have that keeps its records in another way. Each is found in the area beside it. */
export const BENDS: Record<string, { finds: RegExp; area?: string; answer?: (body: Json) => Json; news?: (kinds: string) => string; asks?: (body: Json) => Json; status?: (status: number) => number }> = {
  "the last two rows change places": { finds: / · answers#\.rows · They stand in another order/, answer: (body) => rows(body, (all) => { if (all.length > 1) all.push(...all.splice(-2).reverse()) }) },
  "a row is missing from a long list": { finds: / · answers#\.rows\. · Only the old one has it/, answer: (body) => rows(body, (all) => { if (all.length > 60) all.splice(40, 1) }) },
  "an amount is a hundredth off": { finds: / · answers#\.rows\.amount\.amount · /, answer: (body) => rows(body, (all) => { for (const one of all) if (one.amount?.amount > 1000) one.amount.amount += 0.01 }) },
  "a letter with an accent sorts as one without": { finds: /^\d+\. (find|total|search|beside|change|the company).* · (answers|history|changes)/, asks: (body) => { for (const step of body.steps ?? []) if (step.with?.has) step.with.has = step.with.has.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); return JSON.parse(JSON.stringify(body).replaceAll("Åsblick", "Asblick")) } },
  "a refusal says it in other words": { finds: / · sentence · .*gone.*missing/, answer: (body) => (body?.sentence ? { ...body, sentence: body.sentence.replace("gone", "missing") } : body) },
  "a refusal does not name its field": { finds: / · field · /, answer: (body) => (body?.field ? { ...body, field: undefined } : body) },
  "what is closed is told as unknown": { finds: / · code · /, answer: (body) => (body?.code === "forbidden" ? { ...body, code: "unknown" } : body) },
  "nobody hears that a deal has changed": { finds: / · news · /, news: (kinds) => kinds.split(" ").filter((one) => one !== "deal").join(" ") },
  "a screen is not told what its answer rests on": { finds: / · answers#\.rests\. · Only the old one has it/, answer: (body) => answers(body, (one) => { if (one?.rests?.length > 2) one.rests.pop() }) },
  "a time loses its fraction": { finds: / · (answers#|changes|history)\S*(at|due|closes|happened)\b/, answer: (body) => JSON.parse(JSON.stringify(body).replace(/(\d\dT\d\d:\d\d):\d\d(\.\d+)?/g, "$1:00$2")) },
  "an empty text comes as text": { finds: / · answers#\.rows\.city · /, answer: (body) => rows(body, (all) => { for (const one of all) if (one.city === null) one.city = "" }) },
  "a sum counts one too many": { finds: / · answers#\.groups\.count · /, answer: (body) => answers(body, (one) => { if (one?.groups?.[0]?.count > 10) one.groups[0].count++ }) },
}

export class Bent implements Program {
  what = "bent"
  private servers = new Map<string, ReturnType<typeof Bun.serve>>()
  constructor(readonly inner: Program, readonly bend: string) { if (!BENDS[bend]) throw new Error(`There is no fault called ${bend}.`) }
  private behind(at: Place): Place { return { ...at, port: at.port + 9_000, env: { ...at.env, SCOPE_LISTEN: `127.0.0.1:${at.port + 9_000}` } } }
  private stands(at: Place) {
    const bend = BENDS[this.bend], to = `http://127.0.0.1:${at.port + 9_000}`
    this.servers.set(at.name, Bun.serve({ hostname: "127.0.0.1", port: at.port, idleTimeout: 0, async fetch(ask) {
      const url = new URL(ask.url), head = new Headers(ask.headers)
      head.delete("accept-encoding")
      let body: BodyInit | undefined = ask.method === "GET" ? undefined : new Uint8Array(await ask.arrayBuffer())
      if (url.pathname === "/do" && bend.asks) body = JSON.stringify(bend.asks(JSON.parse(new TextDecoder().decode(body as Uint8Array))))
      const got = await fetch(`${to}${url.pathname}${url.search}`, { method: ask.method, headers: head, body, redirect: "manual", signal: ask.signal }).catch(() => undefined)
      if (!got) return new Response("", { status: 503 })
      if (url.pathname === "/live" && got.ok && bend.news) return new Response(got.body!.pipeThrough(new TextDecoderStream()).pipeThrough(new TransformStream<string, string>({ transform(text, out) { const said = text.replace(/^data: (.*)$/gm, (_, kinds) => { const left = bend.news!(kinds); return left ? `data: ${left}` : ":" }); out.enqueue(said) } })).pipeThrough(new TextEncoderStream()), { headers: got.headers })
      if (url.pathname !== "/do" || !bend.answer) return new Response(got.body, { status: got.status, headers: got.headers })
      const kept = new Headers(got.headers); kept.delete("content-length")
      return new Response(JSON.stringify(bend.answer(await got.json())), { status: got.status, headers: kept })
    } }))
  }
  async begin(at: Place) { this.stands(at); await this.inner.begin(this.behind(at)) }
  async keep(at: Place) { await this.inner.keep(this.behind(at)) }
  async again(at: Place) { await this.inner.again(this.behind(at)) }
  async key(at: Place, name: string, role: string) { return await this.inner.key(this.behind(at), name, role) }
  async end(at: Place) { this.servers.get(at.name)?.stop(true); await this.inner.end(this.behind(at)) }
}

/** Has every fault looked for, some at a time. */
export async function teeth(): Promise<number> {
  const left = Object.keys(BENDS), blunt: string[] = []
  await Promise.all(Array.from({ length: 4 }, async (_, i) => {
    for (let bend = left.shift(); bend; bend = left.shift()) {
      await wait(i * 500)
      const child: Subprocess<"ignore", "pipe", "pipe"> = Bun.spawn([process.execPath, `${import.meta.dir}/same.ts`, `server/${BENDS[bend].area ?? "customers"}`, `--with=bent:${bend}`, "--pairs=2", "--seconds=15", "--quick", `--out=${root}/.look/teeth/${bend.replaceAll(" ", "-")}`], { stdin: "ignore", stdout: "pipe", stderr: "pipe" })
      const text = await new Response(child.stdout).text(), code = await child.exited
      // Not that something was found, but that it was this.
      const line = text.split("\n").find((one) => /^\d+\. /.test(one) && BENDS[bend!].finds.test(one))
      if (!line) blunt.push(bend)
      console.log(line ? `found: ${bend}\n   ${line.slice(0, 300)}` : `${code === 1 ? "NOT FOUND, but other things" : code === 0 ? "NOT FOUND" : "IT BROKE"}: ${bend}\n   ${(text + (await new Response(child.stderr).text())).slice(-700)}`)
    }
  }))
  console.log(blunt.length ? `Not found: ${blunt.join(", ")}` : "Every fault was found.")
  return blunt.length ? 1 : 0
}
