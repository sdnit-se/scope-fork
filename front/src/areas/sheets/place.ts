export type Place = {
  write: (bytes: Uint8Array<ArrayBuffer>) => Promise<void>;
  close: () => Promise<void>;
};

/** Where the archive goes: straight to a file where the browser can do that, and else into memory first. */
export const placeFor = async (name: string): Promise<Place> => {
  const { showSaveFilePicker: pick } = window as unknown as {
    showSaveFilePicker?: (options: object) => Promise<{
      createWritable: () => Promise<Place>;
    }>;
  };
  if (pick) return (await pick({ suggestedName: name })).createWritable();
  const parts: Uint8Array<ArrayBuffer>[] = [];

  return {
    write: async (bytes) => void parts.push(bytes),
    close: async () => {
      const address = URL.createObjectURL(
        new Blob(parts, { type: 'application/zip' }),
      );
      Object.assign(document.createElement('a'), {
        href: address,
        download: name,
      }).click();
      setTimeout(() => URL.revokeObjectURL(address), 60_000);
    },
  };
};
