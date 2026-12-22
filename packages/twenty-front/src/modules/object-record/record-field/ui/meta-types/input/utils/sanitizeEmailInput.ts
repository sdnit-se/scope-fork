import { isNonEmptyString } from '@sniptt/guards';

const NAME_THEN_ADDRESS = /^[^<>]*<([^<>]*)>$/;

export const sanitizeEmailInput = (input: string) => {
  const trimmedInput = input.trim();
  const address = NAME_THEN_ADDRESS.exec(trimmedInput)?.[1].trim();

  return isNonEmptyString(address) ? address : trimmedInput;
};
