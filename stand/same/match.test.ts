import { expect, test } from "bun:test"
import { read, words } from "./letter.ts"
import { Matcher } from "./match.ts"

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`

test("an id that each made for itself is the same from then on, and no other", () => {
  const it = new Matcher()
  expect(it.differs({ id: id(1), on: id(5) }, { id: id(2), on: id(5) })).toEqual([])
  expect(it.differs({ id: id(1) }, { id: id(2) })).toEqual([])
  expect(it.differs({ id: id(1) }, { id: id(3) })).toHaveLength(1)
  expect(it.differs({ id: id(4) }, { id: id(2) })).toHaveLength(1)
  expect(it.over({ steps: [{ with: { id: id(1), text: `see ${id(1)}` } }] })).toEqual({ steps: [{ with: { id: id(2), text: `see ${id(2)}` } }] })
})

test("a difference leaves nothing behind that would hide the next one", () => {
  const it = new Matcher()
  expect(it.differs({ id: id(1), name: "a" }, { id: id(2), name: "b" })).toHaveLength(1)
  expect(it.differs({ id: id(1) }, { id: id(3) })).toEqual([])
})

test("a moment of the run may be a little later, and one that somebody wrote may not", () => {
  const it = new Matcher()
  expect(it.differs("2026-12-25T10:00:00.123456+00:00", "2026-12-25T10:00:01.5Z")).toEqual([])
  expect(it.differs("2026-12-25T10:00:00Z", "2026-12-25T10:00:09Z")).toHaveLength(1)
  it.sent.add(Date.parse("2026-12-25T10:00:00Z"))
  expect(it.differs("2026-12-25T10:00:00Z", "2026-12-25T10:00:01Z")).toHaveLength(1)
  expect(it.differs("2026-12-25", "2026-12-26")).toHaveLength(1)
})

test("equal rows may stand in any order, and others may not", () => {
  const rows = [{ id: id(1), city: "Falun" }, { id: id(2), city: "Falun" }, { id: id(3), city: "Visby" }], it = new Matcher(), rules = { sorted: () => ["city"] }
  expect(it.differs({ rows }, { rows: [rows[1], rows[0], rows[2]] }, "", rules)).toEqual([])
  expect(it.differs({ rows }, { rows: [rows[2], rows[0], rows[1]] }, "", rules)).toHaveLength(1)
  expect(it.differs({ rows }, { rows: [rows[1], rows[0], rows[2]] })).toHaveLength(1)
  expect(it.differs({ rows: rows.slice(0, 1) }, { rows: rows.slice(1, 2) }, "", rules)).toEqual([])
  expect(it.differs({ rows: [rows[2]] }, { rows: [rows[0]] }, "", rules)).not.toEqual([])
})

test("rows that do not say what they are sorted by are not taken for equal", () => {
  const it = new Matcher(), rules = { sorted: () => ["is"] }
  expect(it.differs([{ key: "a", count: 1 }, { key: "b", count: 2 }], [{ key: "a", count: 1 }, { key: "b", count: 3 }], "", rules)).not.toEqual([])
})

test("a row that is missing is named, and one that says something else says what", () => {
  const rows = [{ id: id(1), city: "Falun" }, { id: id(2), city: "Umeå" }], it = new Matcher()
  expect(it.differs(rows, rows.slice(0, 1))).toMatchObject([{ at: ".1", new: undefined }])
  expect(it.differs(rows, [{ ...rows[1], city: "Umea" }, rows[0]])).toContainEqual({ at: ".1.city", old: "Umeå", new: "Umea" })
})

test("what is packed is unpacked, and what is random is matched", () => {
  const it = new Matcher(), packed = (text: string) => Buffer.from(text).toString("base64")
  expect(it.differs(packed(`Hello, this is ${id(1)}`), packed(`Hello, this is ${id(2)}`))).toEqual([])
  expect(it.differs(packed("Hello, this is somebody"), packed("Hello, this is anybody at all"))).toHaveLength(1)
  expect(it.differs("0123456789abcdef0123456789abcdef", "abcdef0123456789abcdef0123456789")).toEqual([])
  expect(it.differs("0123456789abcdef0123456789abcdef", "ffffff0123456789abcdef0123456789")).toHaveLength(1)
})

test("the numbers of history are their own in each, and only their order counts", () => {
  const it = new Matcher(), line = (n: number, call: number, record: number) => ({ n, call: id(call), kind: "deal", id: id(record) })
  expect(it.differs([line(5, 1, 7), line(9, 2, 8)], [line(5, 1, 7), line(6, 2, 8)], "history")).toEqual([])
  expect(it.line(9)).toBe(6)
  expect(it.over({ after: 9, other: 9 })).toEqual({ after: 6, other: 9 })
  expect(it.differs([line(5, 1, 7), line(9, 1, 8)], [line(5, 1, 8), line(6, 1, 7)], "history")).toEqual([])
  expect(it.differs([line(5, 1, 7), line(9, 2, 8)], [line(5, 2, 8), line(6, 1, 7)], "history")).toHaveLength(1)
})

test("a letter is read as whoever gets it does", () => {
  const packed = Buffer.from("Hej åäö\r\nhttps://x.example/?a=1").toString("base64").replace(/(.{20})/g, "$1\r\n")
  const raw = `Subject: Hej\r\n du\r\nContent-Type: multipart/alternative; boundary="b1"\r\n\r\n--b1\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${packed}\r\n--b1\r\nContent-Type: text/html\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n<p>=C3=A5=\r\n!</p>\r\n--b1--\r\n`
  const it = read(raw)
  expect(it.head.subject).toBe("Hej du")
  expect(it.parts?.map((one) => one.text)).toEqual(["Hej åäö\nhttps://x.example/?a=1", "<p>å!</p>"])
  expect(words(it)).toContain("https://x.example/?a=1")
})
