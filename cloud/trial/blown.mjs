// The program with copies of its own functions behind it until it is so large, so what is in it is as real as before.
export function blown(wasm, size) {
  const number = (at) => { let n = 0, shift = 0, b; do { b = wasm[at++]; n += (b & 127) * 2 ** shift; shift += 7 } while (b & 128); return [n, at] }
  const written = (n) => { const out = []; do { out.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128) } while (n); return Buffer.from(out) }
  const parts = [wasm.subarray(0, 8)], section = {}
  for (let at = 8; at < wasm.length;) { const kind = wasm[at], [length, from] = number(at + 1); at = from + length; section[kind] = { from, to: at }; parts.push({ kind, whole: wasm.subarray(from, at) }) }
  let [many, at] = number(section[3].from); const types = []
  for (let i = 0; i < many; i++) { const [type, next] = number(at); types.push(type); at = next }
  ;[many, at] = number(section[10].from); const bodies = []
  for (let i = 0; i < many; i++) { const [length, from] = number(at); bodies.push(wasm.subarray(at, from + length)); at = from + length }
  const own = bodies.length; let all = wasm.length
  for (let i = 0; all < size; i++) { bodies.push(bodies[i % own]); types.push(types[i % own]); all += bodies[i % own].length + 1 }
  const made = { 3: Buffer.concat([written(types.length), ...types.map(written)]), 10: Buffer.concat([written(bodies.length), ...bodies]) }
  return [Buffer.concat(parts.flatMap((one) => one.kind === undefined ? [one] : [Buffer.from([one.kind]), written((made[one.kind] ?? one.whole).length), made[one.kind] ?? one.whole])), bodies.length]
}
