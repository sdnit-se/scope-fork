// The same with a small program, to hold the large one against.
import { Company as Made } from "./rim.js"
export { default } from "./door.js"

const since = Date.now()
export class Company extends Made {
  async stands() {
    this.place ??= (await (await fetch("https://www.cloudflare.com/cdn-cgi/trace")).text().catch(() => "")).match(/^colo=(.*)$/m)?.[1] ?? ""
    return { object: this.env.REVISION, place: this.place }
  }
  async fetch(request) {
    const url = new URL(request.url), [, , what, n] = url.pathname.split("/")
    if (what === "hold") { (this.held ??= []).push(new Uint8Array(Number(n) * 1_048_576).fill(7)); return Response.json({ holds: this.held.reduce((sum, one) => sum + one.length, 0) / 1_048_576, since }) }
    // What the made-up one answers by itself stands at the root there.
    if (["anew", "held", "instances"].includes(what)) return super.fetch(new Request(new URL(url.pathname.slice(2), url), request))
    return super.fetch(request)
  }
}
