import { t } from '@lingui/core/macro';

import { isInPoints } from '@/records/numbers';

/** An amount in kronor the way somebody types it, or what is wrong with it. An empty one is `null`. `read` is how the reader writes numbers. */
export const amountFrom = (
  typed: string,
  read: (text: string) => number | null | undefined,
): number | null | { sorry: string } => {
  const text = typed.trim();
  if (/^[-−–]/.test(text)) {
    return {
      sorry: t`An amount cannot be negative. Write it without the minus sign.`,
    };
  }
  const amount = read(text);
  if (amount === undefined) {
    return {
      sorry: isInPoints(text)
        ? t`Write the amount without points, such as 150 000.`
        : t`The amount could not be read. Write it in digits, such as 150 000 or 150 000,50.`,
    };
  }
  if (amount !== null && amount >= 1e12) {
    return {
      sorry: t`The amount is too large to be saved. Look at the digits.`,
    };
  }

  return amount;
};
