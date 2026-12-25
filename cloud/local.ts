// A finished build, run on a machine of ours by the runtime that Cloudflare has, with nobody's account. It reads the very file that `cf deploy` reads.
import { readFileSync } from "node:fs"
import { Log, LogLevel, Miniflare } from "miniflare"

type How = { port?: number; keeps?: string; secrets?: Record<string, string>; says?: (line: string) => void }

/** Starts what lies in `at`. `keeps` is a folder for the object's database and the files, or nothing to have them for as long as this runs. */
export const started = async (at: string, { port = 0, keeps, secrets = {}, says = () => {} }: How = {}) => {
  const one = `${at}/.cloudflare/output/v1/workers/default`, { manifest, env, ...config } = JSON.parse(readFileSync(`${one}/worker.config.json`, "utf8"))
  // The runtime here knows of no EU.
  delete env.JURISDICTION
  for (const [name, value] of Object.entries(secrets)) env[name] = { type: "text", value }
  const modules = Object.fromEntries(Object.keys(manifest.modules).map((name) => { const { type } = manifest.modules[name], file = readFileSync(`${one}/bundle/${name}`); return [name, { type, contents: type === "wasm" ? file : `${file}` }] }))
  const it = new Miniflare({
    host: "127.0.0.1", port, telemetry: { enabled: false }, ...(keeps && { resourcePersistencePath: keeps }),
    log: new (class extends Log { override log(line: string) { says(`${line}\n`) } })(LogLevel.INFO), handleStructuredLogs: ({ message }) => says(`${message}\n`),
    workers: [{ config: { ...config, env, assets: { directory: `${one}/assets`, hasUserWorker: true }, manifest: { mainModule: manifest.mainModule, modules } }, dev: { stripCfConnectingIp: false } }],
  } as ConstructorParameters<typeof Miniflare>[0])
  return { address: (await it.ready).origin, ends: () => it.dispose() }
}
