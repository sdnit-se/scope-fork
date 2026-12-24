import type { Kind, Write } from './store.ts';

export type Left = { write: Write; at: number };

const PREFIX = 'scope-unsaved';

/** What it was called before. */
const BEFORE = 'shebang-epost-osparat';

const KEPT_MS = 90 * 24 * 60 * 60 * 1000;

export class Unsaved {
  readonly #storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

  readonly #of: string;

  constructor(member: string, kind: Kind, id: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'> = localStorage) {
    this.#storage = storage;
    this.#of = `${PREFIX}:${member}:${kind}:${id}:`;
  }

  keep(write: Write, now = Date.now()): void {
    try {
      this.#storage.setItem(this.#of + write.saveId.editor, JSON.stringify({ write, at: now } satisfies Left));
    } catch {
    }
  }

  forget(write: Write): void {
    const key = this.#of + write.saveId.editor;

    if (this.#read(key)?.write.saveId.sequence === write.saveId.sequence) this.#storage.removeItem(key);
  }

  left(now = Date.now()): Left[] {
    const keys = Array.from({ length: this.#storage.length }, (_, at) => this.#storage.key(at) ?? '').map((key) => this.#moved(key)).filter((key) => key.startsWith(this.#of));
    const found: Left[] = [];

    for (const key of keys) {
      const left = this.#read(key);

      if (left && now - left.at < KEPT_MS) found.push(left);
      else this.#storage.removeItem(key);
    }

    return found.sort((first, second) => first.at - second.at);
  }

  #moved(key: string): string {
    if (!key.startsWith(`${BEFORE}:`)) return key;

    const kept = this.#storage.getItem(key) ?? '';

    this.#storage.removeItem(key);
    this.#storage.setItem(PREFIX + key.slice(BEFORE.length), kept);

    return PREFIX + key.slice(BEFORE.length);
  }

  #read(key: string): Left | undefined {
    try {
      const kept: Partial<Left> | null = JSON.parse(this.#storage.getItem(key) ?? 'null');

      return kept?.write && kept.at !== undefined ? { write: kept.write, at: kept.at } : undefined;
    } catch {
      return undefined;
    }
  }
}
