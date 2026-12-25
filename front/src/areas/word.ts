import { i18n } from '@lingui/core';
import { generateMessageId } from '@lingui/message-utils/generateMessageId';

type Shape = { english: string; names: string[]; fits: RegExp; says: number };

const shapes: Shape[] = [];

/**
 * Lets `word` know a text that has something of its own in it, such as `Your role may not {right} {kind}.` The one that says most itself is
 * tried first, since `{file} is gone.` fits every longer one that ends so.
 */
export const learn = (english: string) => {
  const names: string[] = [];
  const pattern = english
    .replace(/[.*+?^$()|[\]\\]/g, String.raw`\$&`)
    .replace(/\{(\w+)\}/g, (_, name: string) => {
      names.push(name);
      return '(.+?)';
    });

  if (names.length > 0) {
    const says = english.replace(/\{\w+\}/g, '').length;
    const at = shapes.findIndex((one) => one.says < says);
    shapes.splice(at < 0 ? shapes.length : at, 0, {
      english,
      names,
      fits: new RegExp(`^${pattern}$`, 's'),
      says,
    });
  }
};

const ids = new Map<string, string>();

const known = (english: string) => {
  // To work it out takes a while, and a page says the same few hundred words again and again.
  const id = ids.get(english) ?? generateMessageId(english);
  ids.set(english, id);

  return id in i18n.messages ? id : undefined;
};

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
        Object.fromEntries(names.map((name, i) => [name, inside(found[i + 1] ?? '')])),
      );
    }
  }

  return english;
};
