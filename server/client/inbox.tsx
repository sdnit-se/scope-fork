// The inbox as a screen: one question that stays true, and marks that are ordinary changes.
import { type Id } from "./scope.ts"
import { scope, useAnswer, useFind } from "./live.ts"

export function InboxPage({ me }: { me: Id }) {
  const { answer, sorry } = useAnswer(() => scope.act("inbox", {}).then((a) => a.answer), "inbox")
  const marks = useFind("mark", { fields: ["what"], limit: 2000 })
  const mark = (what: string, set: { read_at?: string; dismissed_as?: string }) => {
    const there = marks?.find((one) => one.what === what)
    return there ? scope.set("mark", there.id, set) : scope.make("mark", { member: me, what, ...set })
  }
  return (
    <section>
      <h1>Inkorg ({answer?.unread ?? "…"})</h1>
      {sorry}
      {answer?.items.map((item) => (
        <article key={item.what} data-late={item.late}>
          <a href={`/object/${item.kind}/${item.id}`} onClick={() => mark(item.what, { read_at: new Date().toISOString() })}>{item.read ? item.title : <b>{item.title}</b>}</a> {item.due}
          <button onClick={() => mark(item.what, { dismissed_as: item.facts })}>Dölj</button>
        </article>
      ))}
    </section>
  )
}
