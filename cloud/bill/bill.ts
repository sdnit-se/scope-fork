// Says what a day costs at Cloudflare, by what caused it: bun cloud/bill/bill.ts COUNTED.json [--days=N] [--questions=N]
// COUNTED.json is what `/bill` of meter.js gave after the day. `--days` is for how many such days the month is reckoned, 21 when nothing is said.

/** What Cloudflare gives and takes, from its pages of 23 December 2026. Of the free plan it is for a day, of the paid one (5 dollars) for a month, with the price of a million more. */
export const PLANS = {
  requests: { free: 100_000, paid: 1_000_000, more: 0.15 },
  read: { free: 5_000_000, paid: 25_000_000_000, more: 0.001 },
  written: { free: 100_000, paid: 50_000_000, more: 1 },
  /** GB-s, of an object that is taken for 128 MB whatever it uses. */
  awake: { free: 13_000, paid: 400_000, more: 12.5 },
}
/** Of R2 it is for a month in both plans. */
export const FILES = { a: { free: 1_000_000, more: 4.5 }, b: { free: 10_000_000, more: 0.36 } }

export interface Counted { calls: number; read: number; written: number; asked: number; questions: Record<string, { times: number; read: number; written: number }> }
export interface Bill { bill: Record<string, Counted>; files: { a: number; b: number }; logged: number; alarms: number; begun: number }

/** Cloudflare counts begun millions as whole ones. */
const dearer = (used: number, { paid, more }: { paid: number; more: number }) => Math.ceil(Math.max(0, used - paid) / 1e6) * more

export const month = (day: { requests: number; read: number; written: number; awake: number; a: number; b: number }, days: number) =>
  (["requests", "read", "written", "awake"] as const).reduce((sum, one) => sum + dearer(day[one] * days, PLANS[one]), 0) + (["a", "b"] as const).reduce((sum, one) => sum + dearer(day[one] * days, { paid: FILES[one].free, more: FILES[one].more }), 0)

export const whole = ({ bill, files, alarms }: Bill) => {
  const sum = (what: "calls" | "read" | "written") => Object.values(bill).reduce((all, one) => all + one[what], 0)
  // An alarm that is set is a row written.
  return { requests: sum("calls"), read: sum("read"), written: sum("written") + alarms, awake: 0, ...files }
}

const n = (value: number) => Math.round(value).toLocaleString("en-US").replaceAll(",", " ")
const share = (value: number, of: number) => `${((value / of) * 100).toFixed(value / of < 0.01 ? 2 : 1)} %`

if (import.meta.main) {
  const said = (name: string) => process.argv.find((one) => one.startsWith(`--${name}=`))?.split("=")[1], days = Number(said("days") ?? 21), questions = Number(said("questions") ?? 0)
  const counted: Bill = await Bun.file(process.argv[2]!).json(), all = whole(counted)
  console.log(`${"".padEnd(34)}${"times".padStart(8)}${"read".padStart(12)}${"written".padStart(10)}${"read each".padStart(11)}${"written each".padStart(14)}`)
  for (const [what, one] of Object.entries(counted.bill).sort(([, x], [, y]) => y.read / PLANS.read.free + y.written / PLANS.written.free - x.read / PLANS.read.free - x.written / PLANS.written.free)) {
    console.log(`${what.slice(0, 33).padEnd(34)}${n(one.calls).padStart(8)}${n(one.read).padStart(12)}${n(one.written).padStart(10)}${n(one.read / one.calls).padStart(11)}${(one.written / one.calls).toFixed(1).padStart(14)}`)
    for (const [text, its] of Object.entries(one.questions).sort(([, x], [, y]) => y.read + 50 * y.written - x.read - 50 * x.written).slice(0, questions)) console.log(`      ${n(its.times).padStart(6)} times ${n(its.read).padStart(9)} read ${n(its.written).padStart(7)} written  ${text.replace(/\s+/g, " ").slice(0, 150)}`)
  }
  console.log(`\nOf what the free plan gives a day: ${share(all.requests, PLANS.requests.free)} of the requests (${n(all.requests)}), ${share(all.read, PLANS.read.free)} of the rows read (${n(all.read)}), ${share(all.written, PLANS.written.free)} of the rows written (${n(all.written)})`)
  console.log(`R2: ${all.a} written or listed, ${all.b} read. The log: ${n(counted.logged / 1000)} KB. The program began ${counted.begun} times.`)
  console.log(`On the paid plan: 5 dollars a month and ${month(all, days).toFixed(2)} more`)
}
