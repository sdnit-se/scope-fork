// What Cloudflare runs: the Worker that everybody meets, and the object that is the company.
import * as rim from "./rim.js"
export { default } from "./door.js"

const MINUTE = 60_000

export class Company extends rim.Company {
  /** Which version the object is of, since it takes up a new one a moment after the Worker does, and in which city it stands. It writes nothing. */
  async stands() {
    this.place ??= (await (await fetch("https://www.cloudflare.com/cdn-cgi/trace")).text().catch(() => "")).match(/^colo=(.*)$/m)?.[1] ?? ""
    return { object: this.env.REVISION, place: this.place }
  }

  /**
   * The program is woken, and it says itself when it wants to be woken next. Cloudflare gives an alarm up for good when it has thrown seven times, and lets only one be at
   * work at a time. So this never throws, and it does not wait for what goes on outside: a night with the bookkeeping would hold up every letter. The object stays awake for
   * as long as that takes. Should it go away meanwhile, somebody comes again within a minute.
   */
  async alarm() {
    const { storage } = this.ctx, again = Date.now() + MINUTE
    storage.setAlarm(again)
    super.alarm()
      .then(async () => { if ((await storage.getAlarm()) === again) storage.deleteAlarm() })
      .catch((e) => console.error(JSON.stringify({ level: "error", msg: "what was due broke off, and is tried again", why: `${e}` })))
  }

  /** An object that has no alarm at all, such as one that was put back from a copy, asks the program at once when the next one shall be. */
  async fetch(request) {
    if (!this.minded) {
      this.minded = true
      const { storage } = this.ctx
      if ((await storage.getAlarm()) === null) storage.setAlarm(Date.now())
    }
    return super.fetch(request)
  }
}
