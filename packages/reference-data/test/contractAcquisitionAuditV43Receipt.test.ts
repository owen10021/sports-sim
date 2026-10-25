import { describe, expect, it } from 'vitest';
import v42 from '../data/2026-preseason/contract-acquisition-audit-v42.json';
import v43 from '../data/2026-preseason/contract-acquisition-audit-v43.json';

const retiredCodes = new Set([
  'workout_bonus_present',
  'per_game_roster_bonus_present',
]);

describe('contract acquisition audit V43 simplified bonus policy', () => {
  it('retires fixed workout/per-game acquisition blockers without clearing unrelated blockers', () => {
    expect(v43.version).toBe(43);
    expect(v43.cutoff).toBe(v42.cutoff);
    expect(v43.summary).toEqual({
      total: 2927,
      ready: 1975,
      sourceBlocked: 336,
      capabilityBlocked: 616,
    });
    expect('workout_bonus_present' in v43.reasonCounts).toBe(false);
    expect('per_game_roster_bonus_present' in v43.reasonCounts).toBe(false);
    expect(v43.productionSeedBlocked).toBe(true);

    const before = new Map(v42.results.map((r) => [r.referencePlayerId, r]));
    for (const row of v43.results) {
      const prior = before.get(row.referencePlayerId);
      expect(prior).toBeDefined();
      if (prior?.status !== 'capability_blocked') {
        expect(row).toEqual(prior);
        continue;
      }
      const remaining = prior.reasons.filter(
        (reason) => !retiredCodes.has(reason.code),
      );
      expect(row.reasons).toEqual(remaining);
      expect(row.status).toBe(
        remaining.length === 0 ? 'ready' : 'capability_blocked',
      );
    }
  });
});
