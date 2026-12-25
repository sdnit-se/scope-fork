// What the object promises to a program, tried in workerd itself: node --test cloud/trial
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createCipheriv, createHash, createHmac } from "node:crypto"
import { createServer } from "node:http"
import { world } from "./world.mjs"

let it, outside, url, busy = 0, most = 0
before(async () => {
  it = await world(); await it.start(); assert.equal((await it.ask("/make/2000")).text, "made")
  // Another server, which takes its time and says how many it had at once.
  outside = createServer(async (asks, answers) => {
    most = Math.max(most, ++busy)
    if (asks.url === "/drop") { busy--; return asks.socket.destroy() }
    let body = ""; for await (const one of asks) body += one
    await new Promise((r) => setTimeout(r, 200)); busy--
    answers.end(`${asks.method} ${asks.headers["x-turn"]}${asks.url}<${body}>`)
  }).listen(0, "127.0.0.1"); await new Promise((r) => outside.on("listening", r)); url = `http://127.0.0.1:${outside.address().port}`
})
after(async () => { outside.close(); await it.end() })
const text = async (path, given) => (await it.ask(path, given)).text

test("a request goes in and an answer comes out with status, headers and body", async () => {
  const got = await it.ask("/echo", { method: "POST", body: "å".repeat(100_000), headers: { "x-one": "1" } })
  assert.equal(got.status, 201); assert.match(got.headers["x-head"], /^\d+$/); assert.equal(got.text, "å".repeat(100_000))
})
test("one instance serves everybody, and what an errand took is free again", async () => {
  const before = it.instances(), body = "x".repeat(1_000_000)
  for (let i = 0; i < 100; i++) assert.equal((await text("/echo", { method: "POST", body })).length, body.length)
  assert.equal(it.instances(), before)
})
test("every kind of value goes to the database and comes back", async () => {
  assert.equal(await text("/values"), "[Val.Int { 0: 5 }, Val.Real { 0: 5.5 }, Val.Text { 0: å\0b }, Val.Bytes { 0: [0, 255] }, Val.Null, Val.Int { 0: 1 }, Val.Text { 0: 9223372036854775807 }, Val.Int { 0: 7 }, Val.Text { 0: ? }, Val.Text { 0: integer }, Val.Text { 0: [5,5.5,-7] }, Val.Text { 0: 5 }, Val.Int { 0: 9 }]")
})
test("a refusal says why, in the words of the database", async () => {
  const all = (await text("/refused")).split("\n")
  assert.deepEqual(all.slice(0, 5), ["Why.Alike UNIQUE constraint failed: said.one", "Why.Empty NOT NULL constraint failed: said.what", "Why.Rule CHECK constraint failed: not_long", "Why.Link FOREIGN KEY constraint failed", 'Why.Wrong near "SELEC": syntax error at offset 0'])
  assert.match(all[5], /^Why.Wrong To execute a transaction/)
})
test("what an errand wrote stays, goes, or is done again from the beginning", async () => {
  assert.equal(await text("/stays"), "1 "); assert.equal(await text("/goes"), "gone"); assert.equal(await text("/again"), "1 knows")
  assert.equal(await text("/said"), "stays again")
})
test("a program that breaks off leaves nothing behind, and the next one finds a new instance", async () => {
  const broken = await it.ask("/traps/5"); assert.equal(broken.status, 500); assert.equal(JSON.parse(broken.text).code, "broken"); assert.equal(await text("/stays"), "2 "); assert.equal(await text("/said"), "stays again stays")
  assert.match(it.said, /the program broke off/)
})
test("somebody with the word has it do something with their own hands", async () => {
  assert.deepEqual(await it.commanded(["key", "a name", "owner"], "one\ntwo"), { status: 200, said: "3 key+a name+owner<one\ntwo>" })
})
test("two that wait outside do not disturb each other nor anybody else", async () => {
  const two = Promise.all(["/a", "/b"].map((path) => text("/outside", { method: "POST", body: url + path })))
  await new Promise((r) => setTimeout(r, 100)); const since = performance.now(); assert.equal(await text("/echo"), ""); assert.ok(performance.now() - since < 100)
  assert.deepEqual(await two, ["a: 200 200 POST 2/a<GET 1/a<>>", "b: 200 200 POST 2/b<GET 1/b<>>"]); assert.equal(most, 2)
})
test("a program that may wait can call as deep as any other", async () => {
  assert.equal(await text("/deep/8000"), "4000"); assert.equal(await text("/outside", { method: "POST", body: "deep/8000" }), "8000: 4000")
})
test("a job outside that finds nobody, loses its answer or breaks off comes back and says so", async () => {
  const back = (body) => text("/outside", { method: "POST", body })
  assert.equal(await back("http://nowhere.invalid/a"), "a: Lost.Before"); assert.equal(await back(`${url}/drop`), "drop: Lost.Unsure"); assert.equal(await back(`${url}/trap`), "trap: broke off")
})
test("an errand that wants more memory than there is breaks off alone, and a large one does not stay large", async () => {
  assert.equal((await it.ask("/memory/200")).status, 500)
  const before = it.memory(); for (let i = 0; i < 30; i++) assert.equal(await text("/memory/50"), `${50 * 2 ** 20}`)
  await new Promise((r) => setTimeout(r, 500)); await text("/echo"); const more = it.memory() - before; assert.ok(more < 120, `${more} MB more`)
})
test("ciphers are those of the rest of the world", async () => {
  const seals = createCipheriv("aes-256-gcm", createHash("sha256").update("key").digest(), createHash("sha1").update("nonce").digest().subarray(0, 12)).setAAD(Buffer.from("here"))
  const sealed = Buffer.concat([seals.update("a secret"), seals.final(), seals.getAuthTag()]).toString("hex")
  assert.equal(await text("/crypto"), `${sealed} a secret true true ${createHmac("sha256", "key").update("data").digest("hex")} ${createHmac("sha1", "key").update("data").digest("hex")}`)
})
test("the alarm wakes the program, and a window hears of it", async () => {
  const window = await it.window("/live"), others = await it.window("/live")
  await text("/goes"); await text("/stays"); assert.equal(await text("/alarm/300"), "set"); window.send("ping")
  await new Promise((r) => setTimeout(r, 1000))
  assert.deepEqual(window.heard.toSorted(), ["first", "pong", "stays", "woken"]); assert.deepEqual(others.heard, ["first", "stays", "woken"]); assert.match(await text("/said"), /woken$/)
  await text("/hang-up/1"); await text("/echo"); assert.notEqual(window.heard.at(-1), "bye")
  await text("/hang-up/2"); await text("/echo"); assert.equal(window.heard.at(-1), "bye"); assert.equal(others.heard.at(-1), "bye"); assert.notEqual(window.readyState, WebSocket.OPEN)
})
