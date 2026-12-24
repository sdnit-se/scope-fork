import { untrack } from 'svelte';

export const initial = <Value>(read: () => Value): Value => untrack(read);
