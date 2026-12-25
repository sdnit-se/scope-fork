/**
 * Whether a press beside an open list is for the button that is pressed too, so that one press is enough. While words stand in the list that
 * nobody has picked anything by, it only closes: else what they were looking for would be left out without their seeing it.
 */
export const isForButton = (target: EventTarget | null, words = '') =>
  words.trim() === '' &&
  target instanceof Element &&
  target.closest('button') !== null;
