// What Cloudflare runs: the Worker that everybody meets, and the object that is the company.
import * as rim from "./rim.js"
export { default } from "./door.js"

export class Company extends rim.Company {
  /** Which version the object is of, since it takes up a new one a moment after the Worker does, and in which city it stands. */
  async stands() {
    this.place ??= (await (await fetch("https://www.cloudflare.com/cdn-cgi/trace")).text().catch(() => "")).match(/^colo=(.*)$/m)?.[1] ?? ""
    return { object: this.env.REVISION, place: this.place }
  }
}
