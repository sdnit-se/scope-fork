const hex = (bytes: ArrayBuffer) =>
  [...new Uint8Array(bytes)]
    .map((one) => one.toString(16).padStart(2, '0'))
    .join('');

/** What the server keeps of something that it must not know. */
export const hashOf = async (secret: string) =>
  hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)));

const drawn = (letters: string, length: number) =>
  [...crypto.getRandomValues(new Uint32Array(length))]
    .map((one) => letters[one % letters.length])
    .join('');

/** A key for a program. It is made here, so nobody else has ever seen it. */
export const newKey = () =>
  `scope_${drawn('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 43)}`;

/** A code that one person reads to another, without letters and digits that look alike. */
export const newCode = () =>
  [0, 1, 2, 3].map(() => drawn('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 4)).join('-');
