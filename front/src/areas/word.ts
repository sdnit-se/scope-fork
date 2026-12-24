import { i18n } from '@lingui/core';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

/** The id under which `word` finds what an area says. The old catalogue may have the same English text for something else. */
export const wordId = (english: string) => generateMessageId(english, 'word');

type Shape = { english: string; names: string[]; fits: RegExp };

const shapes: Shape[] = [];

/** Lets `word` know a text that has something of its own in it, such as `Your role may not {right} {kind}.` */
export const learn = (english: string) => {
  const names: string[] = [];
  const pattern = english
    .replace(/[.*+?^$()|[\]\\]/g, String.raw`\$&`)
    .replace(/\{(\w+)\}/g, (_, name: string) => {
      names.push(name);
      return '(.+?)';
    });

  if (names.length > 0) {
    shapes.push({ english, names, fits: new RegExp(`^${pattern}$`, 's') });
  }
};

const known = (english: string) =>
  [wordId(english), generateMessageId(english)].find(
    (id) => id in i18n.messages,
  );

/**
 * What did something, where it was no colleague: an agent or a key by its name. A rule of Scope has a name that says something only to
 * whoever writes one, such as `task-goes-with-its-submission`.
 */
export const through = (name: string) => {
  const said = word(name);

  return said === name && /^[a-z]+([-.][a-z]+)+$/.test(name) ? 'Scope' : said;
};

/** What stands inside another text, such as the name of a field, which may begin with a small letter there. */
const inside = (text: string): string => {
  const large = text.charAt(0).toUpperCase() + text.slice(1);
  const said = word(text) === text ? word(large) : word(text);

  return said === large ? text : large === text ? said : said.charAt(0).toLowerCase() + said.slice(1);
};

/** An English text in the reader's language, for texts that `t` cannot see, such as those from the server. */
export const word = (english: string) => {
  const id = known(english);

  if (id !== undefined) {
    return i18n._(id);
  }
  for (const { english: text, names, fits } of shapes) {
    const found = fits.exec(english);
    const id = found && known(text);

    if (found && id) {
      return i18n._(
        id,
        Object.fromEntries(names.map((name, i) => [name, inside(found[i + 1])])),
      );
    }
  }

  return english;
};
