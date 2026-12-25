const NAMED = /^[^<>]*<([^<>]*)>$/;

/** An address with whose it is before it. Outlook often has the last name first, with a comma in the name: `Lund, Åsa <asa@fjell.example>`. */
const WHOSE =
  /(^|[,;\n])\s*(?:"[^"\n]*"\s*|(?:[^,;\n@<>"]*,)?[^,;\n@<>"]*)<([^<>@\s]+@[^<>@\s]+)>/g;

/** Several that stand in one line, as an address line of Outlook has them. A comma within quotes belongs to a name. */
export const apart = (text: string) =>
  text
    .replace(WHOSE, '$1$2')
    .split(/[;\n]|\s\/\s|,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map((one) => one.trim())
    .filter((one) => one !== '');

/** The e-mail address in what was typed or pasted, such as `Åsa <asa@fjell.example>` or a link to write to her. */
export const addressIn = (text: string) =>
  (NAMED.exec(text.trim())?.[1] ?? text)
    .trim()
    .replace(/^mailto:/i, '')
    .replace(/[.,;]+$/, '');

/** All of them in a line to write to. What is none stays among them, for whoever says so. */
export const addressesIn = (text: string) =>
  apart(text)
    .flatMap((one) => {
      const words = one.split(/\s+/);

      return words.every((word) => word.includes('@')) ? words : [one];
    })
    .map(addressIn);
