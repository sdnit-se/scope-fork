// Stands where `rim.js` will, so that what is around the object can be tried by itself: it answers as the program does, and remembers what it was asked.
import { DurableObject } from "cloudflare:workers"

const DAY = 86_400_000
export class Company extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec("CREATE TABLE IF NOT EXISTS part (file TEXT, n INTEGER, size INTEGER, begins BLOB, PRIMARY KEY (file, n)); CREATE TABLE IF NOT EXISTS heard (id INTEGER PRIMARY KEY, line TEXT)")
  }
  async fetch(request) {
    const url = new URL(request.url), head = Object.fromEntries(request.headers), body = new Uint8Array(await request.arrayBuffer())
    if (url.pathname === "/healthz") return Response.json(this.sql.exec("SELECT line FROM heard ORDER BY id").toArray().map((one) => JSON.parse(one.line)))
    this.sql.exec("INSERT INTO heard (line) VALUES (?)", JSON.stringify({ method: request.method, path: url.pathname, head, size: body.length }))
    if (url.pathname === "/do" && url.search === "?falls") {
      const times = (await this.ctx.storage.get(head["x-scope-call"])) ?? 0
      await this.ctx.storage.put(head["x-scope-call"], times + 1)
      await this.ctx.storage.sync()
      // As when a new version takes over while somebody asks.
      if (times < 2) this.ctx.abort("a new version")
      return Response.json({ times })
    }
    const sent = url.pathname.match(/^\/file\/([^/]+)\/(\d+)$/)
    if (sent) {
      const [, file, n] = sent
      if (file === "closed") return Response.json({ code: "forbidden", sentence: "No." }, { status: 403 })
      if (!head["x-scope-takes"]) return new Response(null, { headers: { "x-scope-takes": `${file}/${n}` } })
      this.sql.exec("INSERT INTO part VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET size = excluded.size, begins = excluded.begins", file, Number(n), Number(head["x-scope-has"]), body)
      return Response.json({})
    }
    if (url.pathname.startsWith("/file/")) {
      const file = url.pathname.slice(6), { size } = this.sql.exec("SELECT coalesce(sum(size), 0) AS size FROM part WHERE file = ?", file).one()
      if (!size) return Response.json({ code: "unknown" }, { status: 404 })
      const [, from, to] = head.range?.match(/bytes=(\d+)-(\d*)/) ?? [undefined, "0", ""], end = to ? Number(to) + 1 : size
      return new Response(null, { status: head.range ? 206 : 200, headers: { "x-scope-pours": `${file} ${from} ${end}`, "content-type": "application/pdf", "x-content-type-options": "nosniff" } })
    }
    return Response.json({ is: "the object", expires: DAY })
  }
}
