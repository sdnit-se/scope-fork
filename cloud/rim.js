// The rim of JavaScript that Cloudflare needs around the program. It carries bytes, begins and ends transactions, and decides nothing.
import { DurableObject } from "cloudflare:workers"
import { Buffer } from "node:buffer"
import * as node from "node:crypto"
import program from "scope.wasm"

const reads = new TextDecoder(), writes = new TextEncoder()
const NOTHING = -1, REFUSED = -2
const NULL = 0, WHOLE = 1, REAL = 2, TEXT = 3, BYTES = 4
const ASKED = 0, WOKEN = 1, OUTSIDE = 2, BACK = 3, BROKE_OFF = 4, COMMANDED = 5, KNOWS = 8
const STAYS = 0, AGAIN = 2, GOES_OUTSIDE = 3
const none = new Uint8Array()
const BROKEN = { code: "broken", sentence: "Something went wrong on the server. It has been logged." }
// An instance never gives memory back, so one that has grown beyond this is let go when its errand has ended.
const LARGE = 32 * 1024 * 1024

// One instance of the program. `sql` is the database it may ask, if any.
class Program {
  constructor(sql, settings) {
    // What waits to be taken, and what the errand wants done when it has ended well.
    let left = none
    const at = (from, length) => new Uint8Array(this.door.memory.buffer, from, length)
    const text = (from, length) => reads.decode(at(from, length))
    const give = (bytes, to, room) => { if (bytes.length <= room) at(to, room).set(bytes); else left = bytes.slice(); return bytes.length }
    const refused = (e) => { left = writes.encode(e.message); return REFUSED }
    const asked = (t, tn, v, vn) => {
      if (!sql) throw Error("There is no database outside.")
      return sql.exec(text(t, tn), ...values(at(v, vn)))
    }
    const env = {
      rim_text: (t, tn, v, vn, to, room) => {
        try {
          const row = asked(t, tn, v, vn).raw().toArray()[0]
          if (row === undefined || row[0] === null) return NOTHING
          const said = `${row[0]}`, size = Buffer.byteLength(said)
          if (size <= room) writes.encodeInto(said, at(to, room)); else left = said
          return size
        } catch (e) { return refused(e) }
      },
      rim_rows: (t, tn, v, vn, to, room) => { try { return give(packed(asked(t, tn, v, vn)), to, room) } catch (e) { return refused(e) } },
      rim_left: () => left.length,
      rim_take: (to, room) => { typeof left === "string" ? writes.encodeInto(left, at(to, room)) : at(to, room).set(left); left = none },
      rim_answer: (from, length) => { this.answer = at(from, length).slice() },
      rim_now: () => Date.now(),
      rim_random: (to, length) => { crypto.getRandomValues(at(to, length)) },
      rim_log: (level, from, length) => { console[level > 3 ? "error" : level > 2 ? "warn" : "log"](text(from, length)) },
      rim_digest: (sha256, d, dn, to, room) => { at(to, room).set(node.createHash(sha256 ? "sha256" : "sha1").update(at(d, dn)).digest()) },
      rim_hmac: (sha256, k, kn, d, dn, to, room) => { at(to, room).set(node.createHmac(sha256 ? "sha256" : "sha1", at(k, kn)).update(at(d, dn)).digest()) },
      rim_seal: (k, kn, n, nn, a, an, d, dn, to, room) => {
        const seals = node.createCipheriv("aes-256-gcm", at(k, kn), at(n, nn)).setAAD(at(a, an)), out = at(to, room)
        out.set(seals.update(at(d, dn))); seals.final(); out.set(seals.getAuthTag(), dn)
      },
      rim_unseal: (k, kn, n, nn, a, an, d, dn, to, room) => {
        const opens = node.createDecipheriv("aes-256-gcm", at(k, kn), at(n, nn)).setAAD(at(a, an)).setAuthTag(at(d + dn - 16, 16))
        try { at(to, room).set(opens.update(at(d, dn - 16))); opens.final(); return 0 } catch { return NOTHING }
      },
      rim_alarm: (moment) => { this.alarm = moment },
      rim_kept: () => this.kept ?? 0n,
      rim_keep: (box) => { this.kept = box },
      rim_setting: (n, nn, to, room) => { const said = settings[text(n, nn)]; return typeof said === "string" ? give(writes.encode(said), to, room) : NOTHING },
      rim_tell: (from, length) => { this.tells.push(text(from, length)) },
      rim_hang_up: () => { this.hangsUp = true },
      rim_web: new WebAssembly.Suspending(async (q, qn, to, room) => {
        const given = at(q, qn).slice(), look = new DataView(given.buffer), end = 8 + look.getUint32(4, true)
        const [first, ...lines] = reads.decode(given.subarray(8, end)).trimEnd().split("\n"), [method, url] = first.split(" ")
        try {
          const got = await fetch(url, { method, headers: lines.map((line) => line.split(/: (.*)/s, 2)), body: given.length > end ? given.subarray(end) : undefined, redirect: "manual", signal: AbortSignal.timeout(look.getUint32(0, true) * 1000) })
          return give(answered(got.status, got.headers, new Uint8Array(await got.arrayBuffer())), to, room)
        } catch (e) { return refused(e) }
      }),
      rim_rest: new WebAssembly.Suspending((milliseconds) => scheduler.wait(milliseconds)),
    }
    this.door = new WebAssembly.Instance(program, { env }).exports
    this.door.__wasm_call_ctors()
  }

  call(errand) {
    const from = this.lend(errand)
    this.door.scope_call(from, errand.length)
    this.door.blood_free(from, errand.length)
    return this.answer
  }

  // The same where the program may wait. It stands still in the middle then, so it needs an instance for itself.
  async wait(errand) { await WebAssembly.promising(this.door.scope_call)(this.lend(errand), errand.length); return this.answer }

  // Lays the errand into the program's memory and says where.
  lend(errand) {
    this.tells = []; this.hangsUp = false; this.alarm = this.answer = undefined
    const from = this.door.blood_alloc(errand.length, 16) >>> 0
    new Uint8Array(this.door.memory.buffer).set(errand, from)
    return from
  }
}

function values(bytes) {
  const look = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), all = []
  for (let i = 0; i < bytes.length;) {
    const kind = bytes[i++]
    if (kind === NULL) all.push(null)
    else if (kind === WHOLE || kind === REAL) { all.push(look.getFloat64(i, true)); i += 8 }
    else {
      const from = i + 4; i = from + look.getUint32(i, true)
      all.push(kind === TEXT ? reads.decode(bytes.subarray(from, i)) : bytes.slice(from, i))
    }
  }
  return all
}

// Rows as `unpacked` in rim.blood reads them. The room is kept for the next time.
let room = new Uint8Array(65536), look = new DataView(room.buffer)
function packed(cursor) {
  let i = 8, n = 0
  const more = (size) => {
    if (i + size <= room.length) return
    const larger = new Uint8Array(Math.max(room.length * 2, i + size))
    larger.set(room); room = larger; look = new DataView(room.buffer)
  }
  const put = (text) => {
    const size = text.length, from = i
    more(4 + size * 3); i += 4
    // Most are short and plain, and for those a call to the encoder costs more than all the rest.
    if (size < 64) for (let n = 0, c; n < size && (c = text.charCodeAt(n)) < 128; n++) room[i++] = c
    if (i - from - 4 < size) i = from + 4 + writes.encodeInto(text, room.subarray(from + 4)).written
    look.setUint32(from, i - from - 4, true)
  }
  for (const name of cursor.columnNames) put(name)
  for (const row of cursor.raw()) {
    n++
    for (const one of row) {
      more(13)
      if (one === null) room[i++] = NULL
      else if (typeof one === "number") { room[i++] = Number.isSafeInteger(one) ? WHOLE : REAL; look.setFloat64(i, one, true); i += 8 }
      else if (typeof one === "string") { room[i++] = TEXT; put(one) }
      else { room[i++] = BYTES; look.setUint32(i, one.byteLength, true); more(4 + one.byteLength); room.set(new Uint8Array(one), i += 4); i += one.byteLength }
    }
  }
  look.setUint32(0, cursor.columnNames.length, true); look.setUint32(4, n, true)
  return room.subarray(0, i)
}

// Bytes and lengths behind each other. A number stands as four bytes.
function joined(...parts) {
  const all = parts.map((one) => typeof one === "number" ? new Uint8Array(Uint32Array.of(one).buffer) : one)
  const out = new Uint8Array(all.reduce((sum, one) => sum + one.length, 0))
  let i = 0
  for (const one of all) { out.set(one, i); i += one.length }
  return out
}

const lines = (headers) => writes.encode([...headers].map(([name, value]) => `${name}: ${value}\n`).join(""))
const answered = (status, headers, body) => { const head = lines(headers); return joined(status, head.length, head, body) }
const errand = (kind, body, knows) => joined(Uint8Array.of(kind | (knows ? KNOWS : 0)), knows?.length ?? 0, knows ?? none, body)

class Undone extends Error {}
class BrokeOff extends Error {}

export class Company extends DurableObject {
  // A window says now and then that it is there still, and that is answered without waking anybody.
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")) }

  // One errand from beginning to end: a transaction, and when it wants something done outside, that and another transaction.
  async done(kind, body) {
    for (;;) {
      const answer = this.whole(kind, body)
      if (answer[0] !== GOES_OUTSIDE) return answer
      const job = answer.subarray(7), other = new Program(undefined, this.env)
      let got = none
      try { got = (await other.wait(errand(OUTSIDE, job))).subarray(7); kind = BACK } catch (e) { broke(e, other); kind = BROKE_OFF }
      body = joined(job.length, job, got)
    }
  }

  whole(kind, body, knows) {
    const { storage } = this.ctx, scope = this.scope ??= new Program(storage.sql, this.env)
    let answer
    try {
      storage.transactionSync(() => {
        try { answer = scope.call(errand(kind, body, knows)) } catch (e) { broke(e, scope); throw new BrokeOff() }
        if (answer[0] !== STAYS && answer[0] !== GOES_OUTSIDE) throw new Undone()
      })
    } catch (e) {
      if (!(e instanceof Undone)) {
        // What broke off left its instance as it stood, so the next errand gets a new one.
        this.scope = undefined
        throw e
      }
      return answer[0] === AGAIN ? this.whole(kind, body, answer.subarray(7)) : answer
    } finally {
      if (scope.door.memory.buffer.byteLength > LARGE) this.scope = undefined
    }
    if (scope.alarm !== undefined) scope.alarm ? storage.setAlarm(scope.alarm) : storage.deleteAlarm()
    // A window that has been told `bye` goes by itself. A line that is only closed here it would notice ten seconds later.
    for (const window of this.ctx.getWebSockets()) { for (const what of scope.hangsUp ? ["bye"] : scope.tells) window.send(what); if (scope.hangsUp) window.close(1012) }
    return answer
  }

  async fetch(request) {
    const { pathname, search } = new URL(request.url), head = writes.encode(`${request.method} ${pathname}${search} HTTP/1.1\n${reads.decode(lines(request.headers))}`)
    let answer
    try { answer = await this.done(ASKED, joined(head.length, head, new Uint8Array(await request.arrayBuffer()))) } catch (e) {
      // It would break off again, so nobody is to ask again, as the door does when the object itself has gone.
      if (e instanceof BrokeOff) return Response.json(BROKEN, { status: 500 })
      throw e
    }
    const look = new DataView(answer.buffer), status = look.getUint16(1, true), end = 7 + look.getUint32(3, true)
    const headers = reads.decode(answer.subarray(7, end)).split("\n").filter(Boolean).map((line) => line.split(/: (.*)/s, 2))
    if (status !== 101) return new Response([204, 304].includes(status) ? null : answer.subarray(end), { status, headers })
    const [theirs, ours] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ours)
    if (answer.length > end) ours.send(reads.decode(answer.subarray(end)))
    return new Response(null, { status, headers, webSocket: theirs })
  }

  async alarm() { await this.done(WOKEN, none) }

  // What `door.js` lets through for whoever has the word that Scope was put here with.
  async commanded(words, comes = "") {
    const named = writes.encode(words.join("\0")), answer = await this.done(COMMANDED, joined(named.length, named, writes.encode(comes))), look = new DataView(answer.buffer)
    return { status: look.getUint16(1, true), said: reads.decode(answer.subarray(7 + look.getUint32(3, true))) }
  }

  webSocketMessage() {}
  webSocketClose(window, code) { try { window.close(code) } catch {} }
}

function broke(e, { door }) {
  const [kind, place, name] = new Uint32Array(door.memory.buffer, door.__blood_last_trap_ptr() >>> 0, 3)
  console.error(JSON.stringify({ level: "error", msg: "the program broke off", why: `${e}`, trap: `kind ${kind} in function ${name} at ${place}`, stack: e.stack }))
}

export default { fetch: (request, env) => env.COMPANY.get(env.COMPANY.idFromName("company")).fetch(request) }
