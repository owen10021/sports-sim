/**
 * Navigation memory: remembers where the player was inside a surface (list
 * filters, sort, active tab, scroll offset) so returning feels continuous.
 *
 * Non-authoritative by construction. It holds view state only, never world
 * facts, never commands, and it is never persisted into the snapshot, replay
 * or RNG. It is keyed by surface plus a stable workspace/entity id, copies on
 * the way in and out, and is invalidated explicitly (or automatically when it
 * was tied to a world revision that has since moved on).
 *
 * Pure: no react-native imports and no simulation imports.
 */

export type FilterValue = string | number | boolean;

export interface SurfaceState {
  readonly filters: Readonly<Record<string, FilterValue>>;
  readonly sort: string;
  readonly tab: string;
  readonly scrollOffset: number;
}

export interface NavigationMemoryOptions {
  /** Maximum remembered surfaces; the least recently used is evicted first. */
  readonly capacity?: number;
}

export interface SaveOptions {
  /** Forget this entry if the world revision differs when it is restored. */
  readonly validForRevision?: number;
}

export interface RestoreOptions {
  readonly currentRevision?: number;
  /** Fail closed when a remembered stable id/filter no longer exists in the current view. */
  readonly validate?: (state: SurfaceState) => boolean;
}

const SEPARATOR = '\u001f';
const DEFAULT_CAPACITY = 32;

export function navigationKey(surface: string, scopeId: string): string {
  return `${surface}${SEPARATOR}${scopeId}`;
}

function surfaceOf(key: string): string {
  const at = key.indexOf(SEPARATOR);
  return at < 0 ? key : key.slice(0, at);
}

interface Entry {
  readonly state: SurfaceState;
  readonly validForRevision: number | undefined;
}

function assertPlain(state: SurfaceState): void {
  if (!Number.isFinite(state.scrollOffset) || state.scrollOffset < 0) {
    throw new RangeError('scrollOffset must be a finite, non-negative number');
  }
  if (typeof state.sort !== 'string' || typeof state.tab !== 'string') {
    throw new TypeError('sort and tab must be strings');
  }
  for (const [name, value] of Object.entries(state.filters)) {
    const ok =
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value));
    if (!ok)
      throw new TypeError(
        `filter "${name}" must be a string, boolean or finite number`,
      );
  }
}

function copy(state: SurfaceState): SurfaceState {
  return {
    filters: { ...state.filters },
    sort: state.sort,
    tab: state.tab,
    scrollOffset: state.scrollOffset,
  };
}

export class NavigationMemory {
  readonly #capacity: number;
  /** Map iteration order is insertion order, so re-inserting marks "most recent". */
  readonly #entries = new Map<string, Entry>();

  constructor(options: NavigationMemoryOptions = {}) {
    const capacity = options.capacity ?? DEFAULT_CAPACITY;
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      throw new RangeError('capacity must be a positive integer');
    }
    this.#capacity = capacity;
  }

  get size(): number {
    return this.#entries.size;
  }

  save(key: string, state: SurfaceState, options: SaveOptions = {}): void {
    assertPlain(state);
    this.#entries.delete(key);
    this.#entries.set(key, {
      state: copy(state),
      validForRevision: options.validForRevision,
    });
    while (this.#entries.size > this.#capacity) {
      const oldest = this.#entries.keys().next();
      if (oldest.done) break;
      this.#entries.delete(oldest.value);
    }
  }

  restore(key: string, options: RestoreOptions = {}): SurfaceState | null {
    const entry = this.#entries.get(key);
    if (!entry) return null;
    if (
      entry.validForRevision !== undefined &&
      options.currentRevision !== undefined &&
      entry.validForRevision !== options.currentRevision
    ) {
      this.#entries.delete(key);
      return null;
    }
    if (options.validate !== undefined) {
      let valid = false;
      try {
        valid = options.validate(copy(entry.state));
      } catch {
        valid = false;
      }
      if (!valid) {
        this.#entries.delete(key);
        return null;
      }
    }
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    return copy(entry.state);
  }

  invalidate(key: string): void {
    this.#entries.delete(key);
  }

  invalidateSurface(surface: string): void {
    for (const key of [...this.#entries.keys()]) {
      if (surfaceOf(key) === surface) this.#entries.delete(key);
    }
  }

  clear(): void {
    this.#entries.clear();
  }
}
