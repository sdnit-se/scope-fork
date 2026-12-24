type Bytes = Uint8Array<ArrayBuffer>;

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let bit = 0; bit < 8; bit++)
    c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;

  return c >>> 0;
});

const sumOf = (bytes: Bytes) => {
  let sum = 0xffffffff;
  for (const byte of bytes) sum = (sum >>> 8) ^ TABLE[(sum ^ byte) & 0xff];

  return (sum ^ 0xffffffff) >>> 0;
};

/** Numbers of two or four bytes each, the way an archive has them. */
const packed = (...parts: [number, 2 | 4][]): Bytes => {
  const bytes = new Uint8Array(parts.reduce((sum, [, size]) => sum + size, 0));
  const view = new DataView(bytes.buffer);
  let at = 0;
  for (const [value, size] of parts) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }

  return bytes;
};

/** An archive that is written while it is made, so that it may be larger than the memory. Nothing in it is packed smaller. */
export const zipped = (write: (bytes: Bytes) => Promise<void> | void) => {
  const names = new TextEncoder();
  const listed: Bytes[] = [];
  let at = 0;
  const out = async (...all: Bytes[]) => {
    for (const bytes of all) {
      await write(bytes);
      at += bytes.length;
    }
  };

  return {
    add: async (name: string, content: Bytes | string) => {
      const bytes =
        typeof content === 'string' ? names.encode(content) : content;
      const said = names.encode(name);
      const start = at;
      // The version that it takes, names in UTF-8, stored as it is, and the first day that an archive knows.
      const facts: [number, 2 | 4][] = [
        [20, 2],
        [0x0800, 2],
        [0, 2],
        [0, 2],
        [0x21, 2],
        [sumOf(bytes), 4],
        [bytes.length, 4],
        [bytes.length, 4],
        [said.length, 2],
        [0, 2],
      ];
      await out(packed([0x04034b50, 4], ...facts), said, bytes);
      listed.push(
        packed(
          [0x02014b50, 4],
          [20, 2],
          ...facts,
          [0, 2],
          [0, 2],
          [0, 2],
          [0, 4],
          [start, 4],
        ),
        said,
      );
    },
    end: async () => {
      const start = at;
      await out(...listed);
      await out(
        packed(
          [0x06054b50, 4],
          [0, 2],
          [0, 2],
          [listed.length / 2, 2],
          [listed.length / 2, 2],
          [at - start, 4],
          [start, 4],
          [0, 2],
        ),
      );
    },
  };
};
