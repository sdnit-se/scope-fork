import { i18n } from '@lingui/core';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

/** The id under which `word` finds what an area says. The old catalogue may have the same English text for something else. */
export const wordId = (english: string) => generateMessageId(english, 'word');

/** An English text in the reader's language, for texts that `t` cannot see, such as those from the server. */
export const word = (english: string) => {
  const id = [wordId(english), generateMessageId(english)].find(
    (id) => id in i18n.messages,
  );

  return id === undefined ? english : i18n._(id);
};
