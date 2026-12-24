import { useMemo, useSyncExternalStore } from 'react';
import { type Id, scope } from 'scope';
import { isDefined } from 'twenty-shared/utils';

import { fileAddress, sendFile } from '@/file/files';

// A list shows the pictures of many records at once. Which file each one has is asked for all of them together and stays true while somebody
// looks, and the files are fetched a few at a time. A file never changes, so each is fetched once.
const looking = new Map<Id, Set<() => void>>();
const files = new Map<Id, Id>();
const addresses = new Map<Id, string>();
const waiting: Id[] = [];
let fetching = 0;
let stop = () => {};
let soon: ReturnType<typeof setTimeout> | undefined;

const tell = (of: Id) => looking.get(of)?.forEach((hear) => hear());

const fetchNext = async () => {
  if (fetching === 6) return;
  const file = waiting.shift();
  if (!isDefined(file)) return;
  fetching++;
  const answer = await fetch(fileAddress(file)).catch(() => undefined);
  if (answer?.ok) {
    addresses.set(file, URL.createObjectURL(await answer.blob()));
    for (const [of, its] of files) if (its === file) tell(of);
  } else addresses.delete(file);
  fetching--;
  void fetchNext();
};

const ask = () => {
  stop();
  const of = [...looking.keys()].slice(-2000);
  if (of.length === 0) return;
  stop = scope.watch(
    () => scope.act('pictures', { of }).then(({ answer }) => answer),
    ({ pictures }) => {
      const found = new Map(pictures.map((one) => [one.of, one.file]));
      for (const id of of) {
        const file = found.get(id);
        if (file === files.get(id)) continue;
        if (isDefined(file)) files.set(id, file);
        else files.delete(id);
        if (isDefined(file) && !addresses.has(file)) {
          addresses.set(file, '');
          waiting.push(file);
          void fetchNext();
        } else tell(id);
      }
    },
  );
};

const look = (of: Id | undefined) => (hear: () => void) => {
  if (!isDefined(of)) return () => {};
  const all = looking.get(of) ?? new Set();
  if (!looking.has(of)) {
    looking.set(of, all);
    clearTimeout(soon);
    soon = setTimeout(ask, 50);
  }
  all.add(hear);
  return () => {
    all.delete(hear);
    if (all.size === 0) looking.delete(of);
  };
};

/** The address of the picture of a person, a colleague, a company or anything else that has one. */
export const usePicture = (of: Id | undefined) =>
  useSyncExternalStore(useMemo(() => look(of), [of]), () => {
    const file = of && files.get(of);
    return (file && addresses.get(file)) || undefined;
  });

/** A picture of the size that is shown, so that a list of people is not a list of photographs. */
const small = async (picture: File): Promise<File> => {
  if (picture.type === 'image/gif') return picture;
  const whole = await createImageBitmap(picture).catch(() => undefined);
  if (!whole) return picture;
  const size = Math.min(1, 512 / Math.max(whole.width, whole.height));
  if (size === 1 && picture.size < 200_000) return picture;
  const canvas = new OffscreenCanvas(whole.width * size, whole.height * size);
  canvas.getContext('2d')?.drawImage(whole, 0, 0, canvas.width, canvas.height);
  const type = picture.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
  return new File([await canvas.convertToBlob({ type })], picture.name, { type });
};

/** Gives a record another picture, or the company its logo when `of` is the setting for that. */
export const setPicture = async (of: Id, picture: File, signal?: AbortSignal) =>
  sendFile(await small(picture), of, { picture: true, signal });

export const dropPicture = (of: Id) => scope.act('picture.drop', { of });
