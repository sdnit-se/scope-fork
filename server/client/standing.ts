// Others make, change and throw away records while somebody works among them. Where rows stand does not change while somebody has their hands on
// them: a button is down, a box is open in one, the keyboard goes from box to box, or the pointer is on its way. What has come meanwhile shows when
// they let go. And a press on a row that has only just come under the pointer was meant for what stood there before, so it is taken for a press
// beside everything.

/** Nobody sees that a row has moved and keeps their finger back in less. */
const UNSEEN = 300
/** By then what has come is drawn, also on a machine that has much to do. */
const DRAWN = 2_000
/** Whoever has touched nothing for so long looks before they go on. */
const AWAY = 60_000
/** A pointer that has not moved for so long has come to where it was going. */
const ARRIVED = 250
/** So long after a press or a key somebody waits for what it does, also when they take the mouse away. */
const DONE = 1_500
/** A press that becomes no click, such as one that marks some words, is over by then. On a phone the click comes a little after the finger has gone. */
const CLICKED = 400
/** Whoever types without looking makes no longer pause. */
const PAUSE = 2_000

const holds = new Set<object>(), waiting = new Set<() => void>()
let isDown = false, isDragged = false, touched = 0, pointed = -Infinity
let checks: ReturnType<typeof setTimeout> | undefined, ends: ReturnType<typeof setTimeout> | undefined

const isAimed = () => performance.now() - pointed < ARRIVED && performance.now() - touched > DONE
const isHeld = () => isDown || isAimed() || (holds.size > 0 && performance.now() - touched < AWAY)

let draw = (does: () => void) => does()
/** By what the screens draw at once. What is drawn a moment later could move a row under a button that has just gone down. */
export const drawsWith = (how: typeof draw) => { draw = how }

/** Shows what waits, unless somebody still has their hands on it. Then it looks again when they may have gone away. */
const letGo = () => {
  clearTimeout(checks)
  if (waiting.size === 0) return
  if (isHeld()) { checks = setTimeout(letGo, isAimed() ? 100 : Math.max(100, touched + AWAY - performance.now())); return }
  const all = [...waiting]
  waiting.clear()
  moves()
  draw(() => { for (const show of all) show() })
}

/** Has all rows stand where they are until what it gives back is called, or until nobody has touched anything for a minute. */
export function hold() {
  const one = {}
  holds.add(one)
  touched = performance.now()
  // Whoever goes on to the next box holds them again within a moment.
  return () => { holds.delete(one); setTimeout(letGo, 50) }
}

/** Shows something that has rows go elsewhere, once nobody has their hands on them. */
export const whenFree = (show: () => void) => {
  if (!isHeld()) { moves(); return draw(show) }
  waiting.add(show)
  letGo()
}

/**
 * Shows one answer after the other to the same question. While rows stand still, `asStood` makes of what stood there and the new answer what can
 * show already. Without it nothing does. The first answer shows at once, as when a column gets more cards while somebody drags one down it.
 */
export function standing<T>(show: (answer: T) => void, asStood: (stood: T, now: T) => T = (stood) => stood) {
  let stood: T | undefined, next = () => {}
  return {
    hear: (now: T) => {
      waiting.delete(next)
      next = () => show((stood = now))
      if (stood === undefined) { moves(); return draw(next) }
      const held = isHeld() ? asStood(stood, now) : stood
      if (held !== stood) show((stood = held))
      whenFree(next)
    },
    leave: () => void waiting.delete(next),
  }
}

/** The rows that stood there, each with what it has now. */
export const rowsAsStood = <T extends { rows: { id: string }[] }>(stood: T, now: T): T => {
  const has = new Map(now.rows.map((row) => [row.id, row]))
  return { ...now, rows: stood.rows.map((row) => has.get(row.id) ?? row) }
}

type Place = { id?: string; box: DOMRect }
const places = (): Place[] => [...document.querySelectorAll<HTMLElement>("[data-row]")].map((one) => ({ id: one.dataset.row, box: one.getBoundingClientRect() })).filter(({ box }) => box.height > 0)

/** Where rows stood before they went elsewhere, for as long as somebody may still have that before their eyes. */
let before: { until: number; rows: Place[] }[] = []
let last: Place[] = [], watched = -Infinity, isWatched = false, isScrolled = false

const look = () => {
  const now = places(), at = performance.now()
  const isSame = now.length === last.length && now.every(({ id, box }, n) => { const was = last[n]; return id === was?.id && box.left === was?.box.left && box.top === was?.box.top })
  before = before.filter(({ until }) => until > at)
  // Whoever scrolls has them move by themselves.
  if (!isSame && !isScrolled) before.push({ until: at + UNSEEN, rows: last })
  last = now
  isScrolled = false
}
/** Looks at each frame where the rows stand, since nobody else knows when a machine that has much to do comes to drawing them. */
const watch = () => {
  look()
  isWatched = performance.now() < watched
  if (isWatched) requestAnimationFrame(watch)
}

/** To be called before rows go elsewhere at once, as when somebody drops a card. */
export const moves = () => {
  watched = performance.now() + DRAWN
  if (isWatched) return
  isWatched = true
  isScrolled = false
  last = places()
  requestAnimationFrame(watch)
}

const rowOf = ({ target }: Event) => target instanceof Element ? target.closest<HTMLElement>("[data-row]") : null

/** Whether another row stood there a moment ago, or none. */
const isNewThere = (event: PointerEvent) => {
  const row = rowOf(event), { clientX: x, clientY: y, timeStamp } = event
  // A machine that has much to do hears of a press some time after it.
  const at = Math.min(timeStamp, performance.now())
  return row !== null && before.some(({ until, rows }) => at < until && rows.length > 0 && !rows.some(({ id, box }) => id === row.dataset.row && box.left <= x && x <= box.right && box.top <= y && y <= box.bottom))
}

let isForNobody = false, isInList = false, pressed: string | undefined, missedUntil = -Infinity, isTold = false
const told = new Set<() => void>()
/** Has somebody told that what they type goes nowhere, since the row that they pressed had just come there. */
export const whenMissed = (tell: () => void) => { told.add(tell); return () => void told.delete(tell) }

/** The event that is sent on from here. */
let ours: Event | undefined
const stop = (event: Event) => {
  // Without a pointerdown there would be no mousedown, by which a box knows that somebody presses beside it.
  if (event.cancelable && !["pointerdown", "touchstart"].includes(event.type)) event.preventDefault()
  event.stopImmediatePropagation()
}

const endsIn = (ms = 0) => { clearTimeout(ends); ends = setTimeout(isUp, ms) }
const isUp = () => { isDown = isDragged = isForNobody = false; letGo() }
const PRESS = ["pointerdown", "mousedown", "touchstart", "pointerup", "mouseup", "touchend", "click", "auxclick", "dblclick", "contextmenu", "dragstart"]
const hearPress = (event: Event) => {
  if (event === ours) return
  // Safari has no pointerdown for the first press after a drag.
  if (event.type === "pointerdown" || (event.type === "mousedown" && !isDown)) {
    clearTimeout(ends)
    isDown = true
    touched = performance.now()
    // They may have gone elsewhere since the last frame.
    if (isWatched) look()
    isForNobody = isNewThere(event as PointerEvent)
    pressed = rowOf(event)?.dataset.row
    // The list to choose from stays open, with the words that were typed in it.
    isInList = event.target instanceof Element && event.target.closest("[role=option]") !== null
    missedUntil = isForNobody && !isInList ? touched + PAUSE : -Infinity
    isTold = false
  } else if (event.type === "dragstart") {
    // A browser drags what lies where the button went down, and a column that has just got more cards may have another one there by then.
    if (isDown && rowOf(event)?.dataset.row !== pressed) isForNobody = true
    isDragged = !isForNobody
  }
  else if (event.type === "pointerup") { touched = performance.now(); endsIn(CLICKED) }
  else if (event.type === "click") endsIn()
  if (!isForNobody) return
  stop(event)
  if (isInList || event.type === "contextmenu" || event.type === "dragstart") return
  // What stands open closes, as it does for any press beside it.
  ours = new (event.constructor as typeof Event)(event.type, event)
  document.body.dispatchEvent(ours)
}

const WRITES = ["Enter", "Tab", "Backspace", "Delete"]
const hearKey = (event: Event) => {
  touched = performance.now()
  if (touched > missedUntil) return
  if (event instanceof KeyboardEvent && (event.ctrlKey || event.metaKey || (event.key.length > 1 && !WRITES.includes(event.key)))) return
  stop(event)
  missedUntil = touched + PAUSE
  if (!isTold) for (const tell of told) tell()
  isTold = true
}

// The words of the screens are read without a page too, where nobody presses anything.
const listens = (type: string, hears: (event: any) => void, how: AddEventListenerOptions = {}) => globalThis.addEventListener?.(type, hears, { capture: true, ...how })
for (const type of PRESS) listens(type, hearPress, { passive: type === "touchstart" })
for (const type of ["keydown", "paste"]) listens(type, hearKey)
// A card that is dragged takes the pointer away from the page, and a finger that scrolls does too.
listens("pointercancel", () => { if (!isDragged) isUp() })
for (const type of ["dragend", "drop"]) listens(type, () => { isDragged = false; touched = performance.now(); endsIn() })
listens("scroll", () => { isScrolled = true }, { passive: true })
listens("pointermove", ({ buttons, pointerType }: PointerEvent) => {
  if (pointerType === "touch") return
  pointed = performance.now()
  // Nobody tells of a button that was let go outside the window or on the bar that scrolls, nor of a card that was gone before it was let go.
  if (isDown && buttons === 0) isUp()
}, { passive: true })
