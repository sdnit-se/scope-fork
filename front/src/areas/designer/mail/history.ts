export type History<Value> = { past: readonly Value[]; present: Value; future: readonly Value[]; group: string | undefined; at: number };

const MOST_STEPS = 200;

const SAME_STEP_MS = 1000;

export const begin = <Value>(present: Value): History<Value> => ({ past: [], present, future: [], group: undefined, at: 0 });

export function record<Value>(history: History<Value>, next: Value, group: string | undefined, now: number): History<Value> {
  if (next === history.present) return history;

  const joins = group !== undefined && group === history.group && now - history.at < SAME_STEP_MS;

  return { past: joins ? history.past : [...history.past, history.present].slice(-MOST_STEPS), present: next, future: [], group, at: now };
}

export function undo<Value>(history: History<Value>): History<Value> {
  const back = history.past.at(-1);

  return back === undefined ? history : { past: history.past.slice(0, -1), present: back, future: [history.present, ...history.future], group: undefined, at: 0 };
}

export function redo<Value>(history: History<Value>): History<Value> {
  const [again, ...future] = history.future;

  return again === undefined ? history : { past: [...history.past, history.present], present: again, future, group: undefined, at: 0 };
}
