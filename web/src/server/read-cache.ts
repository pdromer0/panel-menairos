// The cache of reads, one entry per repo, following hito-1.md «Estados de una lectura»: a read
// lasts 5 minutes, there is at most one read at a time per key, and reloading discards what is
// kept (but waits for a read in progress instead of starting another one).

export type Outcome<T, E> = { ok: true; value: T } | { ok: false; error: E };

/** A finished read and when it finished (milliseconds, from the cache clock). */
export interface Settled<T, E> {
  outcome: Outcome<T, E>;
  at: number;
}

/** The states of the table: Sin leer, Leyendo, En caché and Con error. */
export type ReadState = "unread" | "reading" | "cached" | "failed";

type Entry<T, E> =
  | { state: "reading"; promise: Promise<Settled<T, E>> }
  | { state: "cached" | "failed"; settled: Settled<T, E> };

export interface ReadCacheOptions {
  /** How long a read lasts. */
  ttlMs?: number;
  /** The clock, in milliseconds; only tests replace it. */
  now?: () => number;
}

export interface ReadCache<T, E> {
  /** The kept read of `key`, the one in progress, or a new one. */
  get(key: string, read: () => Promise<Outcome<T, E>>, reload?: boolean): Promise<Settled<T, E>>;
  /** The state of `key` now. */
  state(key: string): ReadState;
  /** Forgets everything, also what is being read: whatever it gives is ignored (a reload of all). */
  clear(): void;
  /** Forgets what is kept of `key` if it is a failure, so the next request reads again. */
  dropFailure(key: string): void;
}

/** 5 minutes. */
export const READ_TTL_MS = 5 * 60 * 1000;

export function createReadCache<T, E>(options: ReadCacheOptions = {}): ReadCache<T, E> {
  const ttlMs = options.ttlMs ?? READ_TTL_MS;
  const now = options.now ?? Date.now;
  const entries = new Map<string, Entry<T, E>>();

  /** «Pasan 5 minutos». A clock that went back also expires it: it cannot say how old it is. */
  function expired(entry: Entry<T, E>): boolean {
    if (entry.state === "reading") {
      return false;
    }
    const elapsed = now() - entry.settled.at;
    return elapsed >= ttlMs || elapsed < 0;
  }

  /** What is kept goes back to Sin leer once expired; a read in progress does not expire. */
  function current(key: string): Entry<T, E> | undefined {
    const entry = entries.get(key);
    if (entry !== undefined && expired(entry)) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  }

  /** Drops every expired entry, so repos taken out of the list do not stay in memory. */
  function sweep(): void {
    for (const [key, entry] of entries) {
      if (expired(entry)) {
        entries.delete(key);
      }
    }
  }

  function start(key: string, read: () => Promise<Outcome<T, E>>): Promise<Settled<T, E>> {
    // `read` starts on the next microtask, once the entry is in place.
    const promise = Promise.resolve().then(read);
    const entry: Entry<T, E> = {
      state: "reading",
      promise: promise.then(
        (outcome) => {
          const settled = { outcome, at: now() };
          // A read whose entry is no longer the current one is ignored («Se ignora»).
          if (entries.get(key) === entry) {
            entries.set(key, { state: outcome.ok ? "cached" : "failed", settled });
          }
          return settled;
        },
        (error: unknown) => {
          if (entries.get(key) === entry) {
            entries.delete(key);
          }
          throw error;
        },
      ),
    };
    entries.set(key, entry);
    return entry.promise;
  }

  return {
    get(key, read, reload = false) {
      sweep();
      const entry = current(key);
      if (entry === undefined) {
        return start(key, read);
      }
      if (entry.state === "reading") {
        return entry.promise;
      }
      if (reload) {
        entries.delete(key);
        return start(key, read);
      }
      return Promise.resolve(entry.settled);
    },
    state(key) {
      return current(key)?.state ?? "unread";
    },
    clear() {
      entries.clear();
    },
    dropFailure(key) {
      if (entries.get(key)?.state === "failed") {
        entries.delete(key);
      }
    },
  };
}
