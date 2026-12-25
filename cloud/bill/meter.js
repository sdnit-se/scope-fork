// The company as Cloudflare runs it, with a meter on it: what each operation, job and question costs, in what Cloudflare bills by. It stands where `main.js` does, for
// the trials alone. `GET /bill` gives what has been counted, and `DELETE /bill` begins anew.
import door from "./door.js"
import * as real from "./main.js"

const none = () => ({ calls: 0, read: 0, written: 0, asked: 0, questions: {} })
let bill = {}, files = { a: 0, b: 0 }, logged = 0, alarms = 0, begun = 0

/** What a line of the log says that was done. The program says it when it ends a call or a job, whichever it was. */
let said = []
for (const how of ["log", "warn", "error"]) {
  const real = console[how]
  console[how] = (...all) => {
    const text = all.join(" ")
    logged += text.length
    if (text[0] === "{") try { const { msg, message, fields, ...more } = JSON.parse(text), of = { ...more, ...fields }; if (["done", "job"].includes(msg ?? message)) said.push((msg ?? message) === "job" ? `job ${of.does}` : of.what) } catch {}
    real(...all)
  }
}

export class Company extends real.Company {
  constructor(ctx, env) {
    super(ctx, env)
    begun++
    const { storage } = ctx, { sql } = storage, of = (all, more) => new Proxy(all, { get: (it, name) => name in more ? more[name] : typeof it[name] === "function" ? it[name].bind(it) : it[name] })
    const exec = (text, ...values) => { const cursor = sql.exec(text, ...values); this.open.push([text, cursor]); return cursor }
    const setAlarm = (...all) => { alarms++; return storage.setAlarm(...all) }
    this.open = []
    this.ctx = of(ctx, { storage: of(storage, { sql: of(sql, { exec }), setAlarm }) })
  }
  /** `name` is what it goes by when the program says nothing of it. */
  async counted(name, does) {
    this.open = []; said = []
    try { return await does() } finally {
      const one = bill[said[0] ?? name] ??= none()
      one.calls++
      for (const [text, cursor] of this.open) {
        const its = one.questions[text] ??= { times: 0, read: 0, written: 0 }
        one.asked++; its.times++
        one.read += cursor.rowsRead; its.read += cursor.rowsRead
        one.written += cursor.rowsWritten; its.written += cursor.rowsWritten
      }
    }
  }
  async fetch(request) {
    const { pathname } = new URL(request.url)
    return this.counted(pathname.replace(/[0-9a-f-]{36}/g, "…"), () => super.fetch(request))
  }
  async alarm(...all) { return this.counted("alarm", () => super.alarm(...all)) }
}

/** R2 counts what writes and lists as one class, and what reads as another. */
const poured = (bucket) => bucket && new Proxy(bucket, { get: (it, name) => (...all) => { if (["put", "list", "createMultipartUpload"].includes(name)) files.a++; else if (["get", "head"].includes(name)) files.b++; return it[name](...all) } })

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === "/bill") {
      const now = { bill, files, logged, alarms, begun }
      if (request.method === "DELETE") { bill = {}; files = { a: 0, b: 0 }; logged = alarms = begun = 0 }
      return Response.json(now)
    }
    return door.fetch(request, { ...env, FILES: poured(env.FILES), COPIES: poured(env.COPIES) }, ctx)
  },
}
