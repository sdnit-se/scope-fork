import { ServerError } from '@apollo/client/errors';
import { isNonEmptyString } from '@sniptt/guards';
import { isDefined } from 'twenty-shared/utils';

type FileImage = { fileId: string; url?: string };

export type ScopeListPhoto = {
  id: string;
  fileId: string;
  url?: string;
  asked: boolean;
  listeners: Set<() => void>;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => string | undefined;
  onLoad: (url: string) => void;
  onError: () => void;
};

export const createScopeListPhotos = (
  field: string,
  load: (ids: string[]) => Promise<Map<string, FileImage | undefined>>,
) => {
  const cache = new Map<string, ScopeListPhoto>();
  const pending = new Set<ScopeListPhoto>();
  let timer: ReturnType<typeof setTimeout>;

  const flush = async () => {
    const batch = [...pending];
    pending.clear();
    if (!batch.length) return;
    for (const photo of batch) photo.asked = true;

    const ids = [...new Set(batch.map(({ id }) => id))];
    const images = await load(ids).catch((error: unknown) => {
      if (
        error instanceof TypeError ||
        (ServerError.is(error) && error.statusCode >= 500)
      ) {
        for (const photo of batch) photo.asked = false;
      }
    });
    for (const photo of batch) {
      const file = images?.get(photo.id);
      if (file?.fileId === photo.fileId && isNonEmptyString(file.url)) {
        photo.url = file.url;
        photo.listeners.forEach((notify) => notify());
      }
    }
  };

  const defer = () => {
    if (!pending.size) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 180);
  };

  const enqueue = (photo: ScopeListPhoto) => {
    pending.add(photo);
    defer();
  };

  const get = (record: { id: string; [name: string]: unknown }) => {
    const files = record[field];
    const file: FileImage | undefined = Array.isArray(files)
      ? files[0]
      : undefined;
    if (
      !isDefined(file) ||
      !isNonEmptyString(file.fileId) ||
      isNonEmptyString(file.url)
    ) {
      return;
    }

    const key = record.id + ':' + file.fileId;
    const cached = cache.get(key);
    if (isDefined(cached)) return cached;

    let retried = false;
    const photo: ScopeListPhoto = {
      id: record.id,
      fileId: file.fileId,
      asked: false,
      listeners: new Set(),
      getSnapshot: () => photo.url,
      subscribe: (listener) => {
        photo.listeners.add(listener);
        if (!photo.asked) enqueue(photo);
        return () => {
          photo.listeners.delete(listener);
          if (!photo.listeners.size) pending.delete(photo);
        };
      },
      onLoad: (url) => {
        if (url === photo.url) retried = false;
      },
      onError: () => {
        if (!isDefined(photo.url)) return;
        photo.url = undefined;
        if (!retried) {
          retried = true;
          photo.asked = false;
          enqueue(photo);
        }
        photo.listeners.forEach((notify) => notify());
      },
    };
    cache.set(key, photo);
    return photo;
  };

  return { get, defer };
};
