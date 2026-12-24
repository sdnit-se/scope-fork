import { getContext, setContext } from 'svelte';

export type Refusal = (act: () => void, more: boolean) => string | undefined;

const KEY = Symbol('refusal');

export const refusal = (): Refusal => getContext<Refusal | undefined>(KEY) ?? (() => undefined);

export const refuseWith = (refuse: Refusal): Refusal => setContext(KEY, refuse);

export function highest(limit: { min: number; max: number }, value: number, fits: (one: number) => boolean): number {
  let [low, high] = [Math.max(limit.min, Math.min(value, limit.max)), limit.max];

  if (fits(high)) return high;

  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);

    [low, high] = fits(middle) ? [middle, high] : [low, middle];
  }

  return low;
}
