import { i18n } from '@lingui/core';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

/** An English text in the reader's language, for texts that `t` cannot see, such as those from the server. */
export const word = (english: string) => {
  const id = generateMessageId(english);

  return id in i18n.messages ? i18n._(id) : english;
};
