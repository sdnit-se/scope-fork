import type { Outcome } from './store.ts';

export type Standing =
  | { is: 'saved' }
  | { is: 'unsaved' }
  | { is: 'saving' }
  | { is: 'retrying' }
  | { is: 'refused'; why: string }
  | { is: 'conflict' }
  | { is: 'gone'; why: 'archived' | 'missing' };

export type Port<Write, Answer extends { revision: number }> = {
  revision: number;
  draft: (sequence: number) => Write;
  send: (write: Write) => Promise<Outcome<Answer>>;
  /** Sends it from a page that closes. */
  last?: (write: Write) => void;
  keep?: (write: Write) => void;
  forget?: (write: Write) => void;
  stored?: (now: Answer) => void;
  standing: (now: Standing) => void;
  later?: (run: () => void, ms: number) => () => void;
};

export const PAUSE_MS = 400;

export const retryAfter = (failures: number): number => Math.min(30_000, 2000 * 2 ** Math.max(0, failures - 1));

const later = (run: () => void, ms: number) => {
  const timer = setTimeout(run, ms);

  return () => clearTimeout(timer);
};

export class Saving<Write, Answer extends { revision: number }> {
  revision: number;

  standing: Standing = { is: 'saved' };

  readonly #port: Port<Write, Answer>;

  #sequence = 0;

  #pending: Write | undefined;

  #flying: Promise<void> | undefined;

  #failures = 0;

  #cancel = () => {};

  #stopped = false;

  constructor(port: Port<Write, Answer>) {
    this.#port = port;
    this.revision = port.revision;
  }

  get clean(): boolean {
    return this.#pending === undefined && this.#flying === undefined;
  }

  touch(): void {
    this.#sequence += 1;
    this.#pending = this.#port.draft(this.#sequence);
    this.#port.keep?.(this.#pending);

    if (this.#closed) return;

    if (this.standing.is === 'saved' || this.standing.is === 'refused') this.#stand({ is: 'unsaved' });

    this.#wait(PAUSE_MS);
  }

  async settle(): Promise<boolean> {
    this.#cancel();

    for (;;) {
      if (this.#flying) await this.#flying;

      const sent = this.#pending;

      if (!sent || !['unsaved', 'retrying'].includes(this.standing.is)) break;

      await this.#go();

      if (this.#pending === sent) break;
    }

    return this.standing.is === 'saved';
  }

  close(): void {
    this.#cancel();

    if (this.#pending && !this.#closed) this.#port.last?.(this.#pending);
  }

  stop(): void {
    this.#stopped = true;
    this.#cancel();
  }

  abandon(): void {
    this.#cancel();

    if (this.#pending) this.#port.forget?.(this.#pending);

    this.#pending = undefined;
  }

  get #closed(): boolean {
    return this.standing.is === 'gone' || this.standing.is === 'conflict';
  }

  #stand(next: Standing): void {
    this.standing = next;
    this.#port.standing(next);
  }

  #wait(ms: number): void {
    this.#cancel();

    if (this.#stopped) return;

    this.#cancel = (this.#port.later ?? later)(() => void this.#go(), ms);
  }

  #go(): Promise<void> {
    const write = this.#pending;

    if (this.#flying || !write || this.#closed) return this.#flying ?? Promise.resolve();

    this.#cancel();
    this.#stand({ is: 'saving' });

    this.#flying = this.#port.send(write).then((outcome) => {
      this.#flying = undefined;
      this.#answered(write, outcome);
    });

    return this.#flying;
  }

  #answered(write: Write, outcome: Outcome<Answer>): void {
    const newer = this.#pending !== write;

    if (outcome.ok) {
      this.revision = outcome.body.revision;
      this.#failures = 0;

      this.#port.forget?.(write);
      this.#port.stored?.(outcome.body);

      if (!newer) this.#pending = undefined;

      this.#stand({ is: newer ? 'unsaved' : 'saved' });

      if (newer) this.#wait(PAUSE_MS);

      return;
    }

    const { code, field } = outcome;

    // Whoever has been signed out meanwhile goes on once they are signed in again.
    if (['busy', 'broken', 'unsure', 'signed-out'].includes(code)) {
      this.#failures += 1;
      this.#stand({ is: 'retrying' });

      return this.#wait(retryAfter(this.#failures));
    }

    if (code === 'unknown') return this.#stand({ is: 'gone', why: field === 'trashed_at' ? 'archived' : 'missing' });

    if (code === 'moved' || (code === 'taken' && !newer)) return this.#stand({ is: 'conflict' });

    this.#stand(newer ? { is: 'unsaved' } : { is: 'refused', why: outcome.message });

    if (newer) this.#wait(PAUSE_MS);
  }
}
