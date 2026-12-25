// workerd with the trial in it, for whoever wants to ask it something.
import { spawn } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, readFileSync, copyFileSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"

const cloud = join(import.meta.dirname, "..")

export async function world(wasm = join(cloud, "scope.wasm"), flags = "") {
  const here = mkdtempSync(join(tmpdir(), "cloud-"))
  // It says when it makes a new instance, which nobody else needs to know.
  writeFileSync(join(here, "rim.js"), readFileSync(join(cloud, "rim.js"), "utf8").replace("this.door.__wasm_call_ctors()", "this.door.__wasm_call_ctors(); console.log('a new instance')")
    // Only the door comes to this one, and there is none here.
    .replace("export default { fetch: (request, env) => ", 'export default { fetch: async (request, env) => request.url.endsWith("/commanded") ? Response.json(await env.COMPANY.get(env.COMPANY.idFromName("company")).commanded(...(await request.json()))) : ')); copyFileSync(wasm, join(here, "scope.wasm")); mkdirSync(join(here, ".data"))
  writeFileSync(join(here, "workerd.capnp"), readFileSync(join(cloud, "workerd.capnp"), "utf8").replace(/\n\);/, `${flags && `\n  v8Flags = ["${flags}"],`}\n);`))
  const free = createServer().listen(0, "127.0.0.1"); await new Promise((r) => free.on("listening", r))
  const { port } = free.address(); await new Promise((r) => free.close(r))
  let said = "", child
  const it = {
    here, get said() { return said }, get pid() { return child.pid },
    // The time until the first answer, with the program compiled anew.
    async start(flags = []) {
      const since = performance.now()
      child = spawn(join(cloud, "node_modules/workerd/bin/workerd"), ["serve", "workerd.capnp", `--socket-addr=http=127.0.0.1:${port}`, ...flags], { cwd: here })
      child.stdout.on("data", (d) => said += d); child.stderr.on("data", (d) => said += d)
      for (;;) { try { await it.ask("/nothing/0"); return performance.now() - since } catch { await new Promise((r) => setTimeout(r, 5)) } if (child.exitCode !== null) throw Error(said) }
    },
    ask: (path, { method = "GET", headers = {}, body } = {}) => new Promise((good, bad) => {
      const asks = request({ host: "127.0.0.1", port, path, method, headers }, (got) => {
        const all = []; got.on("data", (d) => all.push(d)); got.on("end", () => good({ status: got.statusCode, headers: got.headers, text: Buffer.concat(all).toString() }))
      })
      asks.on("error", bad); asks.end(body)
    }),
    commanded: async (...all) => JSON.parse((await it.ask("/commanded", { method: "POST", body: JSON.stringify(all) })).text),
    // An open window, with all that it has heard.
    async window(path) {
      const line = new WebSocket(`ws://127.0.0.1:${port}${path}`); line.heard = []; line.onmessage = ({ data }) => line.heard.push(data)
      await new Promise((good, bad) => { line.onopen = good; line.onerror = bad }); return line
    },
    instances: () => said.split("a new instance").length - 1,
    // Memory of the process in MB.
    memory: () => Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${child.pid}/status`, "utf8"))[1]) / 1024,
    // Processor time that it has used, in ms.
    processor: () => { const all = readFileSync(`/proc/${child.pid}/stat`, "utf8").split(") ")[1].split(" "); return (Number(all[11]) + Number(all[12])) * 10 },
    async stop() { const gone = new Promise((r) => child.on("exit", r)); child.kill(); await gone },
    async end() { await it.stop(); rmSync(here, { recursive: true }) },
  }
  return it
}
