/** Gives the reader a file. */
export const download = (name: string, parts: string[]) => {
  const address = URL.createObjectURL(
    new Blob(parts, { type: 'text/csv;charset=utf-8' }),
  );
  const link = Object.assign(document.createElement('a'), {
    href: address,
    download: name,
  });
  link.click();
  // A browser may still be reading it.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
};
