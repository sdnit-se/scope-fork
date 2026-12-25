// What stands before the company's object: the Worker that everybody meets first, in whichever city they are. It keeps nothing and knows nobody. It takes a
// body whole before the object hears of it, so that a slow line costs the object nothing, it pours files between a browser and R2, which the object
// has said yes to but never holds, and it turns away whoever asks for too much. Files of the front end do not come this way at all.
import PATHS from "./paths.js"

/** The largest input that is not a file, and the parts that a file comes and lies in. Both are the program's own numbers, in `gate.blood` and `records.blood`. */
const LARGEST = 1_310_720, PART = 1_048_576
const SENT = /^\/file\/[^/]+\/\d+$/
/** Lines between this and the object, which nobody else may write or see. */
const OURS = "x-scope-", CALL = `${OURS}call`, POURS = `${OURS}pours`, TAKES = `${OURS}takes`, HAS = `${OURS}has`

const no = (status, code, sentence, headers = {}) => Response.json({ code, sentence }, { status, headers: { "cache-control": "no-store", ...headers } })
const late = () => no(503, "busy", "The server could not answer in time. Try again.", { "retry-after": "1" })

/** Whoever has one of six billion addresses at home has all of them, so of the long ones only the first half counts. */
export const from = (address) => (address.includes(":") ? address.split("::")[0].split(":").slice(0, 4).join(":") : address)

export default {
  async fetch(request, env, ctx) {
    try { return await met(request, env, ctx) } catch (e) {
      console.error(JSON.stringify({ msg: "the door broke", path: new URL(request.url).pathname, why: e.stack }))
      // Whoever has the word for a trial builds it.
      return no(500, "broken", `Something went wrong on the server. It has been logged.${env.GATE && request.headers.get("x-gate") === env.GATE ? ` ${e.stack}` : ""}`)
    }
  },
}

const met = async (request, env, ctx) => {
  const url = new URL(request.url), address = request.headers.get("cf-connecting-ip") ?? ""
  if (url.protocol === "http:" && env.ADDRESS?.startsWith("https:")) return Response.redirect(`${env.ADDRESS}${url.pathname}${url.search}`, 308)
  if (env.GATE && !(await opened(url, request, env))) return url.pathname === `/gate/${env.GATE}` ? let_in(env) : no(403, "forbidden", "This is a trial, and it opens with a word.")
  if (!env.OBJECT || url.pathname === "/version" && url.search === "?candidates" && env.GATE) return candidates(env, ctx)
  if (url.pathname === "/command" && request.method === "POST") return commanded(request, env, ctx)
  const ours = PATHS.some((one) => (one.endsWith("*") ? url.pathname.startsWith(one.slice(0, -1)) : url.pathname === one))
  // An address of the screens has no dot in its last part, and the page finds out what to show.
  if (!ours && !url.pathname.split("/").pop().includes(".")) return env.ASSETS.fetch(new Request(new URL("/", url), request))

  const known = /__Host-twenty-session=/.test(request.headers.get("cookie")) || request.headers.has("authorization")
  // Nobody shuts the others out: strangers have a limit of their own, each by where they come from.
  const turn = await (known ? env.EACH : env.STRANGERS)?.limit({ key: from(address) })
  if (turn && !turn.success) return no(429, "busy", "That is more than one address may ask for at once. Try again in a moment.", { "retry-after": "10" })

  if (!ours) return missing(url, request, env)

  const headers = new Headers(request.headers)
  for (const name of [...headers.keys()]) if (name.startsWith(OURS)) headers.delete(name)
  headers.set("x-forwarded-for", address)
  // What a call goes by, so that it can be sent again when the object has moved or taken up a new version meanwhile. It is done once all the same.
  headers.set(CALL, crypto.randomUUID())
  const ask = { url, method: request.method, headers }
  if (url.pathname === "/version") return Response.json({ revision: env.REVISION, ...(await company(env, ctx).stands()) })
  if (request.headers.get("upgrade") === "websocket") return company(env, ctx).fetch(new Request(request, { headers }))
  if (request.method === "POST" && SENT.test(url.pathname)) return taken(request, env, ctx, ask)

  const body = request.body && (await whole(request))
  if (body === false) return no(413, "invalid", "That is more than Scope takes at once.")
  const answer = await asked(env, ctx, { ...ask, body }, ["GET", "HEAD"].includes(request.method) || ["/do", "/mcp"].includes(url.pathname))
  return dressed(answer, await poured(answer, env, ctx))
}

/**
 * Whoever put Scope here has the word that everything in it is sealed with, and could do anything with it. With that they have it make the first key, or let in
 * somebody who has lost every way: `["key", NAME, ROLE]` as JSON, and behind the first line what is to go along.
 */
const commanded = async (request, env, ctx) => {
  const [given, word] = await Promise.all([request.headers.get("x-scope-secret") ?? "", env.SCOPE_SECRET].map((text) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))))
  if (!crypto.subtle.timingSafeEqual(given, word)) return no(404, "unknown", "There is nothing at this address.")
  const [first, ...rest] = (await request.text()).split("\n"), { status, said } = await company(env, ctx).commanded(JSON.parse(first), rest.join("\n"))
  return new Response(said, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } })
}

// A trial has a word before it. Whoever comes by the address with the word in it has it as a cookie from then on.
const opened = async (url, request, env) => new RegExp(`(^|; )__Host-gate=${env.GATE}(;|$)`).test(request.headers.get("cookie") ?? "") || request.headers.get("x-gate") === env.GATE
const let_in = (env) => new Response(null, { status: 303, headers: { location: "/", "cache-control": "no-store", "referrer-policy": "no-referrer", "set-cookie": `__Host-gate=${env.GATE}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` } })

const objects = ({ JURISDICTION: where }, { exports: { Company } }) => (where ? Company.jurisdiction(where) : Company)
const company = (env, ctx) => objects(env, ctx).getByName(env.OBJECT)

/**
 * An object stays for good where it first came to be, and Cloudflare does not always put it near whoever asked: of the first ones, asked for from Stockholm, one stood in
 * Milan. So until a company has its object this answers with what several of them would be like, and `./deploy` takes the nearest. Those not taken
 * have kept nothing and are gone.
 */
const candidates = async (env, ctx) => {
  const all = await Promise.all(["", "", "", "", "weur", "weur", "weur", "weur", "eeur", "eeur", "eeur", "eeur"].map(async (locationHint, i) => {
    const name = `company-${crypto.randomUUID().slice(0, 8)}`, it = objects(env, ctx).getByName(name, locationHint ? { locationHint } : {}), { place } = await it.stands(), since = Date.now()
    for (let n = 0; n < 10; n++) await it.stands()
    return { name, place, hint: locationHint, ms: (Date.now() - since) / 10 }
  }))
  return Response.json(all.sort((a, b) => a.ms - b.ms))
}

/** Asks the object. One that has just moved, or has taken up a new version, hangs up on whoever is there, and then it is asked `again` when that does no harm. */
const asked = async (env, ctx, { url, ...ask }, again) => {
  for (const wait of [100, 400, 1500, 0]) {
    try {
      return await company(env, ctx).fetch(new Request(url, ask))
    } catch (e) {
      console.error(JSON.stringify({ msg: "the object did not answer", path: url.pathname, why: e.message, again: again && wait > 0 && !e.overloaded }))
      if (!again || wait === 0 || e.overloaded) return late()
      await scheduler.wait(wait)
    }
  }
}

/** The body in one piece, or `false` when it is too large. */
const whole = async (request) => {
  if (Number(request.headers.get("content-length")) > LARGEST) return false
  const parts = []
  let size = 0
  for await (const part of request.body) {
    if ((size += part.length) > LARGEST) return false
    parts.push(part)
  }
  return new Blob(parts).arrayBuffer()
}

/** What the browser gets, without the lines that were meant for this. */
const dressed = (answer, body = answer.body) => {
  if (answer.webSocket) return answer
  const headers = new Headers(answer.headers)
  for (const name of [...headers.keys()]) if (name.startsWith(OURS)) headers.delete(name)
  headers.set("strict-transport-security", "max-age=31536000")
  return new Response(body, { status: answer.status, headers })
}

/** The part of a file that the object says goes out, `FILE FROM TO`. It lies in R2 in parts, and is passed on without being read here. */
const poured = async (answer, env, ctx) => {
  const pours = answer.headers.get(POURS)
  if (!pours) return undefined
  const [file, start, end] = pours.split(" "), to = Number(end)
  let at = Number(start)
  const next = () => {
    const offset = at % PART, length = Math.min(PART - offset, to - at), key = `${file}/${Math.floor(at / PART)}`
    at += length
    return env.FILES.get(key, { range: { offset, length } })
  }
  // Before the first word has gone out it can still be said that there is nothing.
  let part = await next()
  if (!part) throw new Error(`${pours} is not in R2`)
  const { readable, writable } = new FixedLengthStream(to - Number(start))
  ctx.waitUntil((async () => {
    for (;;) {
      // The one after it is asked for while this one goes out.
      const after = at < to ? next() : undefined
      await part.body.pipeTo(writable, { preventClose: true })
      if (!after) return writable.close()
      part = await after
      if (!part) throw new Error(`${pours} is not whole in R2`)
    }
  })().catch((e) => writable.abort(e).catch(() => {})))
  return readable
}

/** A part of a file on its way in. The object says whether, and where to, before a byte of it is taken, and hears what came when all of it lies there. */
const taken = async (request, env, ctx, ask) => {
  const size = Number(request.headers.get("content-length"))
  if (!env.FILES) return no(400, "unset", "Files have no place to lie yet. R2 has to be switched on in the account at Cloudflare.")
  if (!size || size > PART) return no(size ? 413 : 411, "invalid", `A file is sent in parts of ${PART} bytes, the last one maybe less.`)
  ask.headers.set(HAS, `${size}`)
  ask.headers.delete("content-length")
  const may = await asked(env, ctx, ask, true), key = may.headers.get(TAKES)
  if (!key) return dressed(may)
  await env.FILES.put(key, request.body)
  // What a file is shows in how it begins, and only the object can tell.
  const begins = key.endsWith("/0") ? await (await env.FILES.get(key, { range: { offset: 0, length: 1024 } })).arrayBuffer() : new ArrayBuffer(0)
  ask.headers.set(TAKES, key)
  return dressed(await asked(env, ctx, { ...ask, body: begins }, true))
}

/**
 * A file of the front end that this version does not have. Those of older versions are kept for windows that have been open for long, so this is
 * mostly one of a version that is on its way here: a new one reaches some cities seconds before others.
 */
const missing = async (url, request, env) => {
  if (url.pathname.startsWith("/assets/") && !request.headers.has(`${OURS}again`))
    for (const wait of [500, 1500, 3000]) {
      await scheduler.wait(wait)
      const there = await fetch(`${env.ADDRESS}${url.pathname}`, { headers: { [`${OURS}again`]: "1" } }).catch(() => undefined)
      if (there?.ok) return there
      await there?.body?.cancel()
    }
  return no(404, "unknown", "There is nothing at this address.")
}
