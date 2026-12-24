import { createStore } from 'jotai';

export let jotaiStore = createStore();

/** For tests, which begin with nothing known. */
export const resetJotaiStore = () => {
  jotaiStore = createStore();

  return jotaiStore;
};
