import { describe, expect, it } from 'vitest';
import {
  NavigationMemory,
  navigationKey,
  type SurfaceState,
} from '../src/navigation/navigationMemory';

const state = (over: Partial<SurfaceState> = {}): SurfaceState => ({
  filters: { position: 'QB', healthy: true },
  sort: 'overall',
  tab: 'ratings',
  scrollOffset: 240,
  ...over,
});

describe('NavigationMemory', () => {
  it('restores the saved list, filters, sort, tab and scroll position', () => {
    const memory = new NavigationMemory();
    const key = navigationKey('roster', 'org-northfield');
    expect(memory.restore(key)).toBeNull();
    memory.save(key, state());
    expect(memory.restore(key)).toEqual(state());
  });

  it('keys by surface and stable workspace id so surfaces never bleed together', () => {
    const memory = new NavigationMemory();
    const roster = navigationKey('roster', 'org-northfield');
    const board = navigationKey('draft-board', 'org-northfield');
    const other = navigationKey('roster', 'org-southport');
    memory.save(roster, state({ sort: 'age' }));
    memory.save(board, state({ sort: 'grade' }));
    expect(memory.restore(roster)?.sort).toBe('age');
    expect(memory.restore(board)?.sort).toBe('grade');
    expect(memory.restore(other)).toBeNull();
  });

  it('stores copies: mutating what was saved or restored never changes memory', () => {
    const memory = new NavigationMemory();
    const key = navigationKey('roster', 'w1');
    const input = state();
    memory.save(key, input);
    (input.filters as Record<string, string | number | boolean>).position =
      'WR';
    const out = memory.restore(key)!;
    expect(out.filters.position).toBe('QB');
    (out.filters as Record<string, string | number | boolean>).position = 'TE';
    expect(memory.restore(key)!.filters.position).toBe('QB');
  });

  it('invalidates one entry, a whole surface, or everything', () => {
    const memory = new NavigationMemory();
    const a = navigationKey('roster', 'w1');
    const b = navigationKey('roster', 'w2');
    const c = navigationKey('draft-board', 'w1');
    [a, b, c].forEach((k) => memory.save(k, state()));
    memory.invalidate(a);
    expect(memory.restore(a)).toBeNull();
    expect(memory.restore(b)).not.toBeNull();
    memory.invalidateSurface('roster');
    expect(memory.restore(b)).toBeNull();
    expect(memory.restore(c)).not.toBeNull();
    memory.clear();
    expect(memory.restore(c)).toBeNull();
  });

  it('drops memory tied to an older world revision when the world changes underneath', () => {
    const memory = new NavigationMemory();
    const key = navigationKey('trade-offer', 'offer-7');
    memory.save(key, state(), { validForRevision: 12 });
    expect(memory.restore(key, { currentRevision: 12 })).not.toBeNull();
    expect(memory.restore(key, { currentRevision: 13 })).toBeNull();
    // Once dropped it stays dropped.
    expect(memory.restore(key, { currentRevision: 12 })).toBeNull();
  });

  it('keeps entries without a revision tie across revisions', () => {
    const memory = new NavigationMemory();
    const key = navigationKey('standings', 'league');
    memory.save(key, state());
    expect(memory.restore(key, { currentRevision: 99 })).not.toBeNull();
  });

  it('restores view state only when referenced stable ids still validate', () => {
    const memory = new NavigationMemory();
    const key = navigationKey('player-detail', 'player-7');
    memory.save(
      key,
      state({ filters: { playerId: 'player-7', position: 'QB' } }),
    );
    expect(
      memory.restore(key, {
        validate: (saved) => saved.filters.playerId === 'player-7',
      }),
    ).toEqual(state({ filters: { playerId: 'player-7', position: 'QB' } }));
  });

  it('drops navigation memory when a referenced stable id is stale', () => {
    const memory = new NavigationMemory();
    const key = navigationKey('player-detail', 'player-7');
    memory.save(key, state({ filters: { playerId: 'player-7' } }));
    expect(memory.restore(key, { validate: () => false })).toBeNull();
    expect(memory.restore(key, { validate: () => true })).toBeNull();
  });

  it('is bounded: the least recently used entry is evicted first', () => {
    const memory = new NavigationMemory({ capacity: 3 });
    const keys = ['a', 'b', 'c', 'd'].map((id) => navigationKey('s', id));
    memory.save(keys[0]!, state());
    memory.save(keys[1]!, state());
    memory.save(keys[2]!, state());
    memory.restore(keys[0]!); // touch a: b is now the oldest
    memory.save(keys[3]!, state());
    expect(memory.restore(keys[1]!)).toBeNull();
    expect(memory.restore(keys[0]!)).not.toBeNull();
    expect(memory.restore(keys[2]!)).not.toBeNull();
    expect(memory.restore(keys[3]!)).not.toBeNull();
    expect(memory.size).toBe(3);
  });

  it('rejects state that is not plain serializable view state', () => {
    const memory = new NavigationMemory();
    const key = navigationKey('roster', 'w1');
    expect(() =>
      memory.save(key, state({ scrollOffset: Number.NaN })),
    ).toThrow();
    expect(() => memory.save(key, state({ scrollOffset: -1 }))).toThrow();
    expect(() =>
      memory.save(key, {
        ...state(),
        filters: { bad: {} as unknown as string },
      }),
    ).toThrow();
    expect(memory.restore(key)).toBeNull();
  });
});
