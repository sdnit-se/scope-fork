// The rim of JavaScript that Cloudflare needs around the program. It carries bytes and decides nothing.
import { DurableObject } from "cloudflare:workers"
import program from "scope.wasm"

const reads = new TextDecoder(), writes = new TextEncoder()
const NOTHING = -1, REFUSED = -2
const NULL = 0, WHOLE = 1, REAL = 2, TEXT = 3, BYTES = 4

class Scope {
  constructor(storage) {
    const { sql } = storage
    let left, scratch = new Uint8Array(65536), view = new DataView(scratch.buffer), at = 0
    const room = (more) => {
      if (at + more <= scratch.length) return
      const larger = new Uint8Array(Math.max(scratch.length * 2, at + more))
      larger.set(scratch); scratch = larger; view = new DataView(scratch.buffer)
    }
    const text = (from, length) => reads.decode(this.memory().subarray(from, from + length))
    // Puts a text where the program wants it, or keeps it when it is longer than that.
    const give = (said, to, most) => {
      const { read, written } = writes.encodeInto(said, this.memory().subarray(to, to + most))
      if (read === said.length) return written
      left = writes.encode(said)
      return left.length
    }
    const bytes = (given, to, most) => {
      if (given.length <= most) this.memory().set(given, to); else left = given.slice()
      return given.length
    }
    const values = (from, length) => {
      const memory = this.memory(), look = new DataView(memory.buffer, from, length), all = []
      for (let i = 0; i < length;) {
        const kind = memory[from + i++]
        if (kind === NULL) all.push(null)
        else if (kind === WHOLE || kind === REAL) { all.push(look.getFloat64(i, true)); i += 8 }
        else {
          const n = look.getUint32(i, true), start = from + (i += 4)
          all.push(kind === TEXT ? reads.decode(memory.subarray(start, start + n)) : memory.slice(start, start + n)); i += n
        }
      }
      return all
    }
    const asked = (t, tn, v, vn) => sql.exec(text(t, tn), ...(vn ? values(v, vn) : []))
    const refused = (e) => { left = writes.encode(e.message); return REFUSED }
    const put = (value) => {
      room(9)
      if (value === null) scratch[at++] = NULL
      else if (typeof value === "number") { scratch[at++] = Number.isSafeInteger(value) ? WHOLE : REAL; view.setFloat64(at, value, true); at += 8 }
      else if (typeof value === "string") { scratch[at++] = TEXT; name(value) }
      else { const b = new Uint8Array(value); scratch[at++] = BYTES; view.setUint32(at, b.length, true); at += 4; room(b.length); scratch.set(b, at); at += b.length }
    }
    const name = (value) => {
      room(4 + value.length * 3)
      const { written } = writes.encodeInto(value, scratch.subarray(at + 4))
      view.setUint32(at, written, true); at += 4 + written
    }
    const env = {
      rim_text: (t, tn, v, vn, to, most) => {
        try {
          const [row] = asked(t, tn, v, vn).raw().toArray()
          return row === undefined || row[0] === null ? NOTHING : give(typeof row[0] === "string" ? row[0] : `${row[0]}`, to, most)
        } catch (e) { return refused(e) }
      },
      rim_rows: (t, tn, v, vn, to, most) => {
        try {
          const cursor = asked(t, tn, v, vn), names = cursor.columnNames
          at = 8
          for (const one of names) name(one)
          let n = 0
          for (const row of cursor.raw()) { n++; for (const one of row) put(one) }
          view.setUint32(0, names.length, true); view.setUint32(4, n, true)
          return bytes(scratch.subarray(0, at), to, most)
        } catch (e) { return refused(e) }
      },
      rim_left: () => left.length,
      rim_take: (to, most) => { this.memory().set(left.subarray(0, most), to); left = undefined },
      rim_answer: (from, length) => { this.answer = this.memory().slice(from, from + length) },
      rim_now: () => Date.now(),
      rim_random: (to, length) => { crypto.getRandomValues(this.memory().subarray(to, to + length)) },
      rim_log: (level, from, length) => { (level >= 3 ? console.error : console.log)(text(from, length)) },
    }
    this.door = new WebAssembly.Instance(program, { env }).exports
    this.door.__wasm_call_ctors()
  }

  // The memory moves when it grows.
  memory() { return this.seen?.length ? this.seen : (this.seen = new Uint8Array(this.door.memory.buffer)) }

  call(request) {
    const from = this.door.blood_alloc(request.length, 16) >>> 0
    this.memory().set(request, from)
    this.door.scope_call(from, request.length)
    this.door.blood_free(from, request.length)
    return this.answer
  }
}

export class Company extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.scope = new Scope(ctx.storage) }
  async fetch(request) {
    const body = new Uint8Array(await request.arrayBuffer())
    return new Response(this.ctx.storage.transactionSync(() => this.scope.call(body)))
  }
}

export default { fetch: (request, env) => env.COMPANY.get(env.COMPANY.idFromName("one")).fetch(request) }
