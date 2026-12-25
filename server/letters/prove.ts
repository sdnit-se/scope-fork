// Every form of letter through the pretended Amazon and the ordinary mail server of `stand`, with TLS, and read back by a program that knows
// nothing of ours: Python's `email`. The last step of `server/prove/prove.sh` builds both programs and starts this, and with "letters" does only that.
import { $, SQL } from "bun"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { connect as line_to } from "node:tls"
import { connect } from "../client/scope.ts"

const dir = process.env.WORK!, id = () => crypto.randomUUID(), wait = (ms: number) => new Promise((go) => setTimeout(go, ms))
const until = async (holds: () => Promise<boolean>, ms = 15_000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(25)) if (await holds()) return true; return false }
let failed = 0
const is = (what: string, holds: boolean, more: unknown = "") => { if (!holds) failed++; console.log(holds ? "ok  " : "FAIL", what, typeof more === "string" ? more : JSON.stringify(more)) }
const postgres = (db: string) => `postgres://postgres@127.0.0.1:29019/${db}?sslmode=disable`
const setting = async (owner: any, name: string, set: any) => owner.set("setting", (await owner.find("setting", { fields: ["name"], where: { field: "name", is: name } })).rows[0].id, set)

const READ = `
import email, email.policy, hashlib, json, sys, time
def read(raw):
    m = email.message_from_bytes(raw.encode(), policy=email.policy.default)
    text, page = m.get_body(("plain",)), m.get_body(("html",))
    return {
        "from": [[a.display_name, a.addr_spec] for a in m["From"].addresses], "to": [a.addr_spec for h in ("To", "Cc") for a in (m[h].addresses if m[h] else [])], "reply_to": m["Reply-To"] and str(m["Reply-To"]),
        "subject": m["Subject"], "text": text and text.get_content().replace("\\r\\n", "\\n"), "html": page and page.get_content().replace("\\r\\n", "\\n"),
        "pictures": [[p["Content-ID"], p.get_content_type(), p.get_content_disposition(), hashlib.sha256(p.get_content()).hexdigest()] for p in m.walk() if p.get_content_maintype() == "image"],
        "files": [[p.get_filename(), p.get_content_type(), hashlib.sha256(p.get_payload(decode=True)).hexdigest()] for p in m.iter_attachments()] if m.get_content_type() == "multipart/mixed" else [],
        "shape": [p.get_content_type() for p in m.walk()], "headers": {k: str(m[k]) for k in ("Message-ID", "In-Reply-To", "References", "List-Unsubscribe", "List-Unsubscribe-Post", "Bcc") if m[k]},
        "defects": [str(d) for p in m.walk() for d in p.defects], "age": time.time() - m["Date"].datetime.timestamp() if m["Date"] else None, "widest": max(len(line) for line in raw.split("\\r\\n")),
    }
print(json.dumps([read(raw) for raw in json.load(sys.stdin)]))`
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex")
async function readBack(raws: string[]): Promise<any[]> {
  const python = Bun.spawn(["python3", "-I", "-c", READ], { stdin: new Blob([JSON.stringify(raws)]), stdout: "pipe", stderr: "inherit" })
  return JSON.parse(await new Response(python.stdout).text())
}

// With the second after which the tests of any worktree may throw it away, if this program does not come so far as to do it.
const db = `prove_${Math.floor(Date.now() / 1000) + 600}_${id().replaceAll("-", "")}`, root = new SQL(postgres("postgres"), { max: 1 }), sql = new SQL(postgres(db), { max: 3 })
await root.unsafe(`CREATE DATABASE ${db}`)
{
  const door = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } }), port = door.port, base = `http://127.0.0.1:${port}`
  door.stop(true)
  const env = { ...process.env, SCOPE_DATABASE_URL: postgres(db), SCOPE_SECRET: "a sealing word that is long enough to be one", SCOPE_ADDRESS: "https://crm.example.test", SCOPE_LISTEN: `127.0.0.1:${port}` }
  const key = async (role: string) => (await $`${dir}/scope key ${role} ${role}`.env(env).quiet().text()).trim()
  const start = (log: string) => Bun.spawn([`${dir}/scope`, "serve"], { env, stdout: "ignore", stderr: Bun.file(`${dir}/${log}`) }), ready = () => until(() => fetch(`${base}/readyz`).then((r) => r.ok, () => false))
  let program = start("scope.log")
  const stand = Bun.spawn([`${dir}/stand`, `${import.meta.dir}/../../stand/world.json`], { env: { ...process.env, STAND_CERT: process.env.SSL_CERT_FILE! }, stdout: "pipe", stderr: "inherit" })
  try {
    const places = JSON.parse(new TextDecoder().decode((await stand.stdout.getReader().read()).value))
    const ask = async (method: string, path: string, body?: unknown) => (await fetch(`${places.control}/${path}`, { method, body: body && JSON.stringify(body) })).json() as Promise<any>
    if (!(await ready())) throw new Error(await Bun.file(`${dir}/scope.log`).text())
    // No role writes letters, so this does it as Scope.
    const owner: any = connect(base, await key("owner")), inside: any = connect(base, await key("scope")), mail_port = places.smtps.split(":").pop()
    const amazon = { value: `smtps://AKIAEXAMPLESMTP@localhost:${mail_port}`, secret: "smtp-secret" }, other = { value: `smtps://u%40example.test@localhost:${mail_port}`, secret: "a password" }
    await setting(owner, "mail", amazon)
    await setting(owner, "mail.from", { value: "crm@scope.example.test" })
    await setting(owner, "mail.senders", { value: ["Åsa på Scope <hello@scope.example.test>", "unknown.example.test"] })
    await setting(owner, "mail.set", { value: "letters" })

    const write = async (all: any[]) => {
      const made = all.map(({ text = "Hej", html, pictures, files, way_out, headers, ...set }) => ({ kind: "letter", id: id(), make: true, set: { recipient: "kim@kund.example.test", goes_by: "letter.send", content: JSON.stringify({ text, html, pictures, files, way_out, headers }), ...set } }))
      await inside.change(made)
      return made.map((one) => one.id) as string[]
    }
    const state = async (one: string) => (await owner.find("letter", { fields: ["state", "said", "known_as", "held"], where: { field: "id", is: one } })).rows[0]
    const ends = (one: string, how: string, ms = 15_000) => until(async () => (await state(one)).state === how, ms)
    /** What arrived, by the id of the letter that Scope wrote. */
    const arrived = async () => { const all = new Map<string, any[]>(); for (const one of await ask("GET", "letters")) { const mine = /^Message-ID: <([^@]+)@/m.exec(one.raw)![1]; all.set(mine, [...(all.get(mine) ?? []), one]) } return all }

    // Amazon waits ten seconds for the next word, and then says so and hangs up. Meanwhile the rest goes on.
    const silent = new Promise<[string, number]>((over) => {
      let said = "", since = 0
      const line = line_to({ host: "localhost", port: Number(mail_port), ca: readFileSync(process.env.SSL_CERT_FILE!) })
      line.on("data", (some) => { said += some; since ||= Date.now() }).on("close", () => over([said, Date.now() - since]))
    })

    // Pictures stand with a record, in parts of a megabyte. The two together weigh nearly as much as they may.
    const small = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"), large = Buffer.from(crypto.getRandomValues(new Uint8Array(65_536)).toHex().repeat(39), "latin1")
    const pictures: any[] = []
    for (const [cid, bytes] of [["logo@1", small], ["large", large]] as const) {
      const of = id()
      await owner.make("note", {}, of)
      for (let n = 0; n * 1_048_576 < bytes.length; n++) await sql`INSERT INTO part (record, n, bytes) VALUES (${of}, ${n}, ${bytes.subarray(n * 1_048_576, (n + 1) * 1_048_576)})`
      pictures.push({ of, cid, kind: "image/png", bytes })
    }
    const files = [{ of: pictures[1].of, name: "Offert på båten, 1 (räksmörgås).pdf", kind: "application/pdf" }, { of: pictures[0].of, name: "a\"b;c.txt", kind: "text/csv" }]
    const shown = (some: any[]) => some.map(({ bytes, ...one }) => one), long = "å".repeat(12_000), way_out = "https://crm.example.test/out/" + "a".repeat(43)
    const forms: any[] = [
      { subject: "Möte på fredag om båten, räksmörgåsen och allt annat som vi inte hann med förra gången 🚤", text: "Vi ses på fredag.\n.\n..\nHälsningar\n\n.\n" },
      { subject: "Plain, but as long as nobody ever writes a subject and longer still, so that it has to go on to another line", text: `${long}\n${"x".repeat(12_000)}` },
      { subject: "With a page", text: "Hej", html: `<p>Räksmörgås ${long}</p>\n.\n`, way_out, sender: "hello@scope.example.test" },
      { subject: "With a picture", text: "Hej", html: '<p><img src="cid:logo@1"></p>', pictures: pictures.slice(0, 1), copies: ["bo@kund.example.test"], hidden_copy: "crm@scope.example.test", reply_to: "crm@scope.example.test" },
      { subject: "With five megabytes", text: "Hej", html: '<p><img src="cid:logo@1"><img src="cid:large"></p>', pictures },
      { subject: "With files", text: "Hej", html: '<p><img src="cid:logo@1"></p>', pictures: pictures.slice(0, 1), files },
      { subject: "Re: \"Båten\"", text: "Ja.", sender_name: "Sven \"Svenne\" Säljare, Scope", headers: [{ name: "In-Reply-To", value: "<1@kund.example.test>" }, { name: "References", value: Array.from({ length: 10 }, (_, i) => `<${i}${"r".repeat(60)}@kund.example.test>`).join(" ") }] },
      { subject: "Hi\r\nBcc: spy@example.test\r\n\r\nx", text: "Hej", sender_name: "x\r\nBcc: spy@example.test" },
    ]
    const flat = (text: string) => text.replace(/\s+/g, " ")
    for (const [name, mail] of [["Amazon", amazon], ["an ordinary server", other]] as const) {
      await setting(owner, "mail", mail)
      const ids = await write(forms.map((form) => ({ ...form, pictures: form.pictures && shown(form.pictures) })))
      const went = (await Promise.all(ids.map((one) => ends(one, "sent", 40_000)))).every(Boolean), all = await arrived(), came = ids.map((one) => all.get(one) ?? [])
      const read = await readBack(came.map(([one]) => one?.sent ?? "From: nobody\r\n\r\n")), wrong: unknown[] = []
      for (let i = 0; i < forms.length; i++) {
        const form = forms[i], one = came[i][0], got = read[i], now: any = await state(ids[i])
        const is_so = (what: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) wrong.push(`${form.subject.slice(0, 20)}: ${what}: ${JSON.stringify(a)?.slice(0, 200)} and not ${JSON.stringify(b)?.slice(0, 200)}`) }
        is_so("times", came[i].length, 1)
        is_so("what breaks the rules for mail", [...one?.odd ?? [], ...got.defects], [])
        is_so("a line of 998 at most", got.widest <= 998, true)
        is_so("a time of now", Math.abs(got.age) < 300, true)
        is_so("from", got.from, [[form.sender_name ? flat(form.sender_name) : form.sender ? "Åsa på Scope" : "", form.sender ?? "crm@scope.example.test"]])
        is_so("to", got.to, ["kim@kund.example.test", ...form.copies ?? []])
        is_so("handed over for", one?.to, ["kim@kund.example.test", ...form.copies ?? [], ...form.hidden_copy ? [form.hidden_copy] : []])
        is_so("answers", got.reply_to, form.reply_to ?? null)
        is_so("subject", got.subject, flat(form.subject))
        is_so("text", got.text, form.text)
        is_so("page", got.html, form.html ?? null)
        is_so("pictures", got.pictures, (form.pictures ?? []).map((p: any) => [`<${p.cid}>`, p.kind, "inline", sha(p.bytes)]))
        is_so("files", got.files, (form.files ?? []).map((file: any) => [file.name, file.kind, sha(pictures.find((p) => p.of === file.of)!.bytes)]))
        is_so("shape", got.shape, form.files ? ["multipart/mixed", "multipart/alternative", "text/plain", "multipart/related", "text/html", "image/png", ...form.files.map((file: any) => file.kind)] : form.pictures ? ["multipart/alternative", "text/plain", "multipart/related", "text/html", ...form.pictures.map(() => "image/png")] : form.html ? ["multipart/alternative", "text/plain", "text/html"] : ["text/plain"])
        is_so("headers", got.headers, {
          "Message-ID": `<${now.known_as}@${name === "Amazon" ? "eu-north-1.amazonses.com" : (form.sender ?? "crm@scope.example.test").split("@")[1]}>`, ...Object.fromEntries((form.headers ?? []).map((one: any) => [one.name, one.value])),
          ...form.way_out ? { "List-Unsubscribe": `<${form.way_out}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {},
        })
        is_so("what the server said", now.said, one?.said)
      }
      is(`every form of letter goes through ${name} and is read back as it was written`, went && wrong.length === 0, wrong.length ? wrong : "")
    }
    const waiting = JSON.stringify((await ask("GET", "amazon/queue")).waiting), first = [...await arrived()].filter(([, [one]]) => one.server === "amazon").map(([mine]) => mine)
    is("Amazon's reports name each letter by our id and its own", first.length === forms.length && (await Promise.all(first.map(async (mine) => { const its = (await state(mine)).known_as; return its !== mine && waiting.includes(`\\"letter\\":[\\"${mine}\\"]`) && waiting.includes(its) }))).every(Boolean))

    const log = await Bun.file(`${dir}/scope.log`).text()
    is("the log tells of every letter and of nothing that one says", log.split('"letter.send"').length > 2 * forms.length && !log.includes("crm.example.test/out/") && !log.includes("cid:"))

    await setting(owner, "mail", amazon)
    const due = () => sql`UPDATE call SET due = now() WHERE due IS NOT NULL AND timer IS NULL AND began IS NULL`
    const times = async (one: string) => ((await arrived()).get(one) ?? []).length
    for (const [what, way, how, there] of [
      ["is refused before it is handed over", { to: "smtp RCPT TO", how: "refuse", status: 450, reason: "4.2.1 later" }, "waiting", 0], ["finds nobody there", { to: "smtp connect", how: "drop" }, "waiting", 0], ["is refused when it is handed over", { to: "smtp .", how: "refuse", text: "454 Throttling failure: Maximum sending rate exceeded." }, "waiting", 0],
      ["gets no answer though it was taken", { to: "smtp .", how: "lose" }, "unsure", 1], ["gets no answer and was not taken", { to: "smtp .", how: "drop" }, "unsure", 0],
    ] as const) {
      await ask("POST", "ways", way)
      const [one] = await write([{ subject: what }])
      const ended = await until(async () => { const [job] = await sql`SELECT tries, state, trouble FROM job WHERE steps::text LIKE ${`%${one}%`}`; return job?.tries > 0 && job.state === how && job.trouble !== "It has not come to an end." && (await state(one)).state === how }, 15_000)
      const before = await times(one)
      await due()
      if (how === "waiting") await ends(one, "sent"); else await wait(700)
      const after = await times(one)
      is(`a letter that ${what} ${how === "waiting" ? "goes later, once" : "is not sent again by itself"}`, ended && before === there && after === (how === "waiting" ? 1 : there) && (await state(one)).state === (how === "waiting" ? "sent" : "unsure"), { before, after, ...await state(one) })
      if (how === "unsure") {
        await owner.act("letter.settle", { letter: one, arrived: there === 1 })
        is("and somebody who has looked says how it ended", await ends(one, "sent") && await times(one) === 1)
      }
    }
    const [stranger] = await write([{ subject: "From a stranger", sender: "x@unknown.example.test" }])
    await until(async () => (await sql`SELECT 1 FROM job WHERE steps::text LIKE ${`%${stranger}%`} AND trouble LIKE '%not authorized%'`).length === 1)
    is("what Amazon does not send from it says, and nothing has left", (await state(stranger)).state === "waiting" && await times(stranger) === 0 && (await sql`SELECT trouble FROM job WHERE steps::text LIKE ${`%${stranger}%`}`)[0]?.trouble.includes("not authorized"))

    const [said, stood] = await silent
    is("whoever says nothing is hung up on after ten seconds, as at Amazon", said === "220 stand ESMTP\r\n451 4.4.2 Timeout waiting for data from client.\r\n" && stood >= 9_900 && stood < 14_000, `${said.replaceAll("\r\n", " / ")} ${stood} ms`)

    /** The shortest time between two of these letters, in milliseconds. */
    const between = async (ids: string[]) => { const came = await arrived(), at = ids.map((one) => Date.parse(came.get(one)![0].at)).sort((a, b) => a - b); return Math.min(...at.slice(1).map((when, i) => when - at[i])) }
    const some = (n: number, what: string) => Array.from({ length: n }, (_, i) => ({ subject: `${what} ${i}` })), all_sent = async (ids: string[]) => (await Promise.all(ids.map((one) => ends(one, "sent", 30_000)))).every(Boolean)
    const many = await write(some(25, "Copy")), started = Date.now(), went = await all_sent(many), gap = await between(many)
    is("twenty-five letters leave one by one, ten a second at most", went && gap >= 99, `${gap} ms between two at least, ${((Date.now() - started) / 1000).toFixed(1)} s in all`)
    await setting(owner, "mail.pause", { value: 0.4 })
    const apart: string[] = []
    for (let i = 0; i < 4; i++) apart.push(...await write(some(1, "By itself")))
    is("so do those that are written one by one, as far apart as the setting says", await all_sent(apart) && await between(apart) >= 399, `${await between(apart)} ms`)
    const left = await write(some(8, "Left"))
    program.kill()
    await program.exited
    const before = (await arrived()).size
    await wait(1_000)
    program = start("again.log")
    is("and those that waited while Scope was down", await ready() && await all_sent(left) && await between(left) >= 399 && (await arrived()).size > before + 4, `${await between(left)} ms`)
  } finally {
    program.kill(); stand.kill()
    await Promise.all([program.exited, stand.exited, sql.end()])
    await root.unsafe(`DROP DATABASE ${db} WITH (FORCE)`)
    await root.end()
  }
}
console.log(failed ? `${failed} failed` : "ok: letters hold")
process.exit(failed ? 1 : 0)
